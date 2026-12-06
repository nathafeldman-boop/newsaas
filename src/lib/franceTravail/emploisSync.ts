import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { runFranceTravailStream, type StreamResult } from "@/lib/franceTravail/sync";
import type { FranceTravailQuery } from "@/lib/franceTravail/client";
import { DEPARTEMENTS } from "@/lib/seo/departements";

// CDI et CDD ouverts aux débutants (07/11 : « plus personne ne cherche
// d'alternance en ce moment », demande de Nathan). France Travail compte des
// centaines de milliers de CDI/CDD : on ne garde que les offres où moins
// d'un an d'expérience suffit, les plus récentes d'abord.
//
// - « full » (une fois par nuit) : chaque région métropolitaine, CDI puis
//   CDD, publiées depuis 14 jours (plafond de l'API : ~1 150 par recherche,
//   soit au plus ~30 000 offres).
// - « fresh » (toutes les heures) : France entière, publiées depuis 1 jour.
//
// Une offre CDI/CDD que ni l'une ni l'autre ne revoit pendant
// STALE_AFTER_DAYS est retirée (pourvue, trop ancienne ou sortie du
// plafond) : les synchros de nuit des alternances ne les revoient pas.

// - « seo » (27/11, Nathan : « pages SEO seulement ») : tous les CDI/CDD,
//   expérience demandée ou non, par département et par jour de création
//   (le plafond de ~1 150 résultats par recherche n'est pas atteint à cette
//   échelle). Importés avec seo_only = true : fiche publique et sitemaps
//   /sitemap-emplois-*.xml pour Google, jamais montrés aux inscrits. Chaque
//   passage relit un des SEO_DAYS derniers jours ; une offre SEO publiée
//   depuis plus de SEO_DAYS + 1 jours est retirée.

export type EmploisMode = "full" | "fresh" | "seo";

const REGIONS = ["11", "24", "27", "28", "32", "44", "52", "53", "75", "76", "84", "93", "94"];
const TYPES = ["CDI", "CDD"];
// Pas de tri ni de publieeDepuis : le 7/11 (premier passage), avec sort=1 et
// publieeDepuis=1, France Travail a renvoyé la même page de 150 offres pour
// chaque fenêtre Range (2 400 lues, 299 distinctes). Fenêtres de dates de
// création, comme la synchro des offres fraîches (offresFraiches.ts), dont
// la pagination marche.
const BASE: FranceTravailQuery = { experience: "1" };
const CONCURRENCY = 4;
const TIME_BUDGET_MS = 240_000;
export const STALE_AFTER_DAYS = 3;
const FRESH_WINDOW_HOURS = 3;
const FULL_DAYS = 14;
const FULL_WINDOW_DAYS = 2;

// Format attendu par l'API : sans millisecondes.
function ftDate(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
}

export const SEO_DAYS = 30;

// 2/12 (Nathan : relancer l'import SEO doucement après la saturation du 28/11) :
// un passage toutes les 2 h (Nathan, 2/12), sur un jour ET un cinquième des
// départements (~2 000 offres au lieu de ~10 000). Le cycle complet
// (30 jours × 5 tranches) prend 12,5 jours.
// 6/12 : toutes les 6 h (131 000 offres actives, base saturée par les relectures complètes).
export const SEO_PERIOD_MS = 6 * 3_600_000;
export const SEO_SLICES = 5;
// 6/12 (Nathan) : 5 000 nouvelles fiches SEO par jour au plus, soit 1 250
// par passage (4 passages/jour, SEO_PERIOD_MS).
export const SEO_MAX_NEW_PER_RUN = 1_250;

function seoTick(now: number): number {
  return Math.floor(now / SEO_PERIOD_MS);
}

// Jour relu par un passage « seo ».
export function seoDayIndex(now: number = Date.now()): number {
  return seoTick(now) % SEO_DAYS;
}

// Tranche de départements relue : change quand les SEO_DAYS jours ont été vus.
export function seoSliceIndex(now: number = Date.now()): number {
  return Math.floor(seoTick(now) / SEO_DAYS) % SEO_SLICES;
}

export function emploisQueries(mode: EmploisMode, now: number = Date.now()): FranceTravailQuery[] {
  if (mode === "seo") {
    const day = seoDayIndex(now);
    const window = {
      minCreationDate: ftDate(now - (day + 1) * 86_400_000),
      maxCreationDate: ftDate(now - day * 86_400_000),
    };
    const slice = seoSliceIndex(now);
    return DEPARTEMENTS.filter((_, i) => i % SEO_SLICES === slice).flatMap((d) =>
      TYPES.map((typeContrat) => ({ typeContrat, departement: d.code, ...window })),
    );
  }
  if (mode === "fresh") {
    const window = { minCreationDate: ftDate(now - FRESH_WINDOW_HOURS * 3_600_000), maxCreationDate: ftDate(now) };
    return TYPES.map((typeContrat) => ({ ...BASE, typeContrat, ...window }));
  }
  const windows = Array.from({ length: FULL_DAYS / FULL_WINDOW_DAYS }, (_, i) => ({
    minCreationDate: ftDate(now - (i + 1) * FULL_WINDOW_DAYS * 86_400_000),
    maxCreationDate: ftDate(now - i * FULL_WINDOW_DAYS * 86_400_000),
  }));
  return REGIONS.flatMap((region) =>
    TYPES.flatMap((typeContrat) => windows.map((window) => ({ ...BASE, typeContrat, region, ...window }))),
  );
}

async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const lanes = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      results.push(await worker(item));
    }
  });
  await Promise.all(lanes);
  return results;
}

// Grands départements (28/11, premier passage SEO : Bouches-du-Rhône,
// Rhône, Nord…) : au-delà de la première page, France Travail renvoie la
// même page, quelle que soit la fenêtre Range. On redécoupe alors la journée
// en deux, jusqu'à SEO_SPLIT_DEPTH fois (tranches de 3 h), pour que chaque
// recherche tienne dans une page.
const SEO_SPLIT_DEPTH = 3;
const PAGINATION_IGNORED = /pagination ignorée par l'API/;

export function splitWindow(query: FranceTravailQuery): [FranceTravailQuery, FranceTravailQuery] | null {
  if (!query.minCreationDate || !query.maxCreationDate) return null;
  const from = Date.parse(query.minCreationDate);
  const to = Date.parse(query.maxCreationDate);
  const mid = from + Math.floor((to - from) / 2);
  return [
    { ...query, maxCreationDate: ftDate(mid) },
    { ...query, minCreationDate: ftDate(mid) },
  ];
}

async function runSplitting(
  run: (q: FranceTravailQuery) => Promise<StreamResult>,
  query: FranceTravailQuery,
  depth: number,
): Promise<StreamResult[]> {
  const result = await run(query);
  const halves = depth < SEO_SPLIT_DEPTH && result.errors.some((e) => PAGINATION_IGNORED.test(e)) ? splitWindow(query) : null;
  if (!halves) return [result];
  // La première page de cette recherche est déjà en base : on garde son
  // compte, sans l'erreur, et on relit les deux moitiés.
  const kept = { ...result, errors: result.errors.filter((e) => !PAGINATION_IGNORED.test(e)) };
  const [a, b] = await Promise.all(halves.map((h) => runSplitting(run, h, depth + 1)));
  return [kept, ...a, ...b];
}

async function deactivateOldSeoOffers(admin: ReturnType<typeof createAdminClient>, now: number) {
  const { count, error } = await admin
    .from("offers")
    .update({ is_active: false }, { count: "exact" })
    .eq("source", "france_travail")
    .eq("is_active", true)
    .eq("seo_only", true)
    .lt("published_at", new Date(now - (SEO_DAYS + 1) * 86_400_000).toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function deactivateStaleEmplois(admin: ReturnType<typeof createAdminClient>, now: number) {
  const { data, error } = await admin
    .from("offers")
    .update({ is_active: false })
    .eq("source", "france_travail")
    .eq("is_active", true)
    .in("contract_type", ["cdi", "cdd"])
    .eq("seo_only", false)
    .lt("last_seen_at", new Date(now - STALE_AFTER_DAYS * 86_400_000).toISOString())
    .select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

export async function handleEmploisSync(request: NextRequest, mode: EmploisMode) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  if (!process.env.FRANCE_TRAVAIL_CLIENT_ID || !process.env.FRANCE_TRAVAIL_CLIENT_SECRET) {
    return NextResponse.json({ skipped: "FRANCE_TRAVAIL_CLIENT_ID/SECRET non configurés." });
  }

  const startedAt = Date.now();
  const syncStartedAt = new Date(startedAt).toISOString();
  const deadline = startedAt + TIME_BUDGET_MS;
  const admin = createAdminClient();

  const newBudget = mode === "seo" ? { remaining: SEO_MAX_NEW_PER_RUN } : undefined;
  const run = (query: FranceTravailQuery) =>
    runFranceTravailStream(admin, syncStartedAt, query, { deadline, emploi: true, seoOnly: mode === "seo", newBudget });
  const results: StreamResult[] = (
    await runPool(emploisQueries(mode), CONCURRENCY, (query) => (mode === "seo" ? runSplitting(run, query, 0) : run(query).then((r) => [r])))
  ).flat();
  const errors = results.flatMap((r) => r.errors);
  const truncated = results.filter((r) => r.truncated).length;

  // Retrait seulement après une passe complète, sans erreur ni coupure :
  // une nuit en panne ne vide pas le catalogue.
  let deactivated = 0;
  if (mode === "seo") {
    deactivated = await deactivateOldSeoOffers(admin, startedAt).catch((err: unknown) => {
      errors.push(`deactivate seo: ${err instanceof Error ? err.message : String(err)}`);
      return 0;
    });
  } else if (mode === "full" && truncated === 0 && errors.length === 0) {
    deactivated = await deactivateStaleEmplois(admin, startedAt).catch((err: unknown) => {
      errors.push(`deactivate: ${err instanceof Error ? err.message : String(err)}`);
      return 0;
    });
  }

  const summary = {
    mode,
    ...(mode === "seo" ? { seoDay: seoDayIndex(startedAt), seoSlice: seoSliceIndex(startedAt) } : {}),
    queries: results.length,
    fetched: results.reduce((sum, r) => sum + r.fetched, 0),
    mapped: results.reduce((sum, r) => sum + r.mapped, 0),
    upserted: results.reduce((sum, r) => sum + r.upserted, 0),
    capped: results.filter((r) => r.capped).length,
    truncated,
    deactivated,
    ...(newBudget ? { created: SEO_MAX_NEW_PER_RUN - newBudget.remaining } : {}),
  };
  console.log(`sync-france-travail-emplois: ${JSON.stringify(summary)}`);
  if (errors.length > 0) console.error(`sync-france-travail-emplois errors: ${errors.slice(0, 10).join(" | ")}`);
  return NextResponse.json({ ...summary, errors });
}
