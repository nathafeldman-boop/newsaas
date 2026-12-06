import type { createAdminClient } from "@/lib/supabase/admin";
import {
  isStructuredAlternance,
  queryLabel,
  searchFranceTravailPage,
  PAGE_SIZE,
  MAX_RANGE_END,
  type FranceTravailJob,
  type FranceTravailQuery,
} from "@/lib/franceTravail/client";
import { mapFranceTravailJob } from "@/lib/franceTravail/mapOffer";
import { computeOfferFingerprint } from "@/lib/offers/fingerprint";
import { computeOfferQualityScore } from "@/lib/offers/quality";

// Un "stream" = une recherche France Travail (mot-clé, éventuellement
// limitée à un département) parcourue page par page jusqu'au plafond de
// l'API (~1 150 résultats), avec upsert dans "offers" (source=
// france_travail). Partagé par sync-france-travail (national) et
// sync-france-travail-departements.

const MAX_PAGES = Math.ceil((MAX_RANGE_END + 1) / PAGE_SIZE);

// `ineffective` : recherche par nature de contrat dont la première page ne
// ramène pas des offres d'alternance (filtre ignoré ou refusé par l'API) --
// l'appelant se rabat alors sur les mots-clés. `capped` : plafond de l'API
// atteint, il reste probablement des offres au-delà.
export type StreamResult = {
  fetched: number;
  mapped: number;
  upserted: number;
  errors: string[];
  truncated: boolean;
  ineffective?: boolean;
  capped?: boolean;
};

let contactEmailColumnMissing = false;
function withoutContactEmail<T extends { contact_email?: string | null }>(row: T): Omit<T, "contact_email"> {
  const { contact_email: _omit, ...rest } = row;
  void _omit;
  return rest;
}

// Offres France Travail prêtes pour l'upsert dans "offers" (aussi utilisé
// par la synchro des offres fraîches, offresFraiches.ts).
// seoOnly : offres importées seulement pour Google (voir emploisSync.ts,
// mode « seo »). Le flux débutants (emploi sans seoOnly) écrit
// seo_only = false : une offre d'abord importée pour Google devient visible
// des inscrits dès que la recherche « moins d'un an d'expérience » la revoit.
export function toOfferRows(
  jobs: FranceTravailJob[],
  syncStartedAt: string,
  options: { emploi?: boolean; seoOnly?: boolean } = {},
) {
  return jobs
    .map((job) => mapFranceTravailJob(job, options))
    .filter((o): o is NonNullable<typeof o> => o !== null)
    .map((o) => ({
      ...o,
      last_seen_at: syncStartedAt,
      content_fingerprint: computeOfferFingerprint(o.title, o.company),
      quality_score: computeOfferQualityScore(o),
      ...(options.emploi ? { seo_only: options.seoOnly === true } : {}),
    }));
}

// Part minimale d'offres d'alternance (champs structurés) sur la première
// page pour considérer qu'un filtre natureContrat fonctionne.
const MIN_ALTERNANCE_SHARE = 0.8;

export async function runFranceTravailStream(
  admin: ReturnType<typeof createAdminClient>,
  syncStartedAt: string,
  what: string | FranceTravailQuery,
  options: { departement?: string; deadline?: number; expectAlternance?: boolean; emploi?: boolean; seoOnly?: boolean; newBudget?: { remaining: number } } = {},
): Promise<StreamResult> {
  let fetched = 0;
  let mapped = 0;
  let upserted = 0;
  const errors: string[] = [];
  const label = options.departement ? `${queryLabel(what)} (${options.departement})` : queryLabel(what);
  let previousFirstId: string | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    if (options.deadline && Date.now() > options.deadline) return { fetched, mapped, upserted, errors, truncated: true };
    if (options.newBudget && options.newBudget.remaining <= 0) return { fetched, mapped, upserted, errors, truncated: true };
    const rangeStart = page * PAGE_SIZE;
    const rangeEnd = Math.min(rangeStart + PAGE_SIZE - 1, MAX_RANGE_END);

    let jobs;
    try {
      const result = await searchFranceTravailPage(what, rangeStart, rangeEnd, options.departement);
      jobs = result.jobs;
    } catch (err) {
      errors.push(`${label} range ${rangeStart}-${rangeEnd}: ${err instanceof Error ? err.message : String(err)}`);
      // Page suivante inutile si celle-ci a échoué (ex: quota, auth). Une
      // recherche par nature de contrat refusée dès la première page compte
      // comme inefficace : l'appelant repasse aux mots-clés.
      if (options.expectAlternance && page === 0) return { fetched, mapped, upserted, errors, truncated: false, ineffective: true };
      break;
    }

    if (jobs.length === 0) return { fetched, mapped, upserted, errors, truncated: false }; // plus de résultats
    // Même page que la précédente : l'API ignore la fenêtre Range pour cette
    // recherche (7/11, import CDI/CDD). Inutile de relire 8 fois les mêmes.
    if (page > 0 && jobs[0]?.id && jobs[0].id === previousFirstId) {
      errors.push(`${label}: page ${page} identique à la précédente, pagination ignorée par l'API`);
      return { fetched, mapped, upserted, errors, truncated: false };
    }
    previousFirstId = jobs[0]?.id ?? null;
    if (options.expectAlternance && page === 0) {
      const share = jobs.filter(isStructuredAlternance).length / jobs.length;
      if (share < MIN_ALTERNANCE_SHARE) {
        errors.push(`${label}: ${Math.round(share * 100)} % d'offres d'alternance en première page, filtre ignoré, repli sur les mots-clés`);
        return { fetched, mapped, upserted, errors, truncated: false, ineffective: true };
      }
    }
    fetched += jobs.length;

    const rows = toOfferRows(jobs, syncStartedAt, { emploi: options.emploi, seoOnly: options.seoOnly });
    mapped += rows.length;
    const withEmail = rows.filter((r) => r.contact_email).length;
    if (withEmail > 0) console.log(`France Travail ${label} : ${withEmail}/${rows.length} offres avec email recruteur`);

    if (rows.length > 0) {
      // Import pour Google : jamais d'écriture sur une offre déjà en base (une
      // offre débutants resterait sinon cachée aux inscrits).
      const upsertOptions = { onConflict: "source,external_id", ignoreDuplicates: options.seoOnly === true };
      // newBudget : plafond de nouvelles fiches par passage (import SEO, voir
      // emploisSync.ts). Avec ignoreDuplicates, select("id") ne renvoie que
      // les lignes réellement créées.
      let error: { message: string } | null;
      if (options.newBudget) {
        const res = await admin
          .from("offers")
          .upsert(contactEmailColumnMissing ? rows.map(withoutContactEmail) : rows, upsertOptions)
          .select("id");
        error = res.error;
        if (!error) options.newBudget.remaining -= res.data?.length ?? 0;
      } else {
        ({ error } = await admin
          .from("offers")
          .upsert(contactEmailColumnMissing ? rows.map(withoutContactEmail) : rows, upsertOptions));
      }
      // Colonne offers.contact_email pas encore créée en base : on retente
      // sans elle, et on s'en souvient pour la suite -- la synchro ne doit
      // jamais s'arrêter pour ça.
      if (error && !contactEmailColumnMissing && /contact_email/.test(error.message)) {
        contactEmailColumnMissing = true;
        console.error("France Travail: colonne offers.contact_email absente, emails recruteurs ignorés", error.message);
        ({ error } = await admin.from("offers").upsert(rows.map(withoutContactEmail), upsertOptions));
      }
      if (error) {
        errors.push(`upsert ${label} range ${rangeStart}-${rangeEnd}: ${error.message}`);
      } else {
        upserted += rows.length;
      }
    }

    // Dernière page : moins de résultats que demandé (la fenêtre au plafond
    // de l'API est plus courte que PAGE_SIZE, d'où la taille demandée).
    if (jobs.length < rangeEnd - rangeStart + 1) return { fetched, mapped, upserted, errors, truncated: false };
  }

  // Toutes les pages pleines jusqu'au plafond de l'API (ou sortie sur
  // erreur : pas de plafond dans ce cas).
  return { fetched, mapped, upserted, errors, truncated: false, capped: errors.length === 0 && fetched > 0 };
}
