import { unstable_cache } from "next/cache";
import { PUBLIC_OFFER_COLUMNS, type PublicOfferRow } from "@/lib/offers/fetchPublicOffers";
import { normalizeTitle } from "@/lib/seo/metiers";
import { createCatalogClient } from "@/lib/supabase/catalog";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";
import type { PlacementType as ContractType } from "@/types/database";

// Offres par période, repérées dans l'intitulé (aucune date de début
// structurée dans les offres ; les descriptions, trop lourdes le 09/10, ne
// sont relues que pour les stages, devenus peu nombreux) :
// « stage de fin d'études » (PFE, 6 mois, M2, 3A), « stage janvier 2027 »,
// « alternance janvier 2027 » (rentrée décalée). Recherches d'automne des
// étudiants. Lecture en cache 1 h, rôle service, comme l'index des pages.

export type PeriodKey = "stage/fin-d-etudes" | "stage/janvier-2027" | "alternance/janvier-2027";

const EARLY_2027 =
  /janv(ier|\.)?\s*(20)?27\b|fevr?(ier|\.)?\s*(20)?27\b|(a partir de|des|debut|demarrage)\s+(mi-?)?(janvier|fevrier)|debut 2027/;

type OfferPeriod = {
  type: ContractType;
  slug: string;
  name: string;
  pattern: RegExp;
};

export const OFFER_PERIODS: Record<PeriodKey, OfferPeriod> = {
  "stage/fin-d-etudes": {
    type: "stage",
    slug: "fin-d-etudes",
    name: "Stage de fin d'études",
    pattern: /\bpfe\b|\btfe\b|fin d'?\s?etudes|fin de cursus|stage de fin|\b6 mois\b|\bsix mois\b|\bm2\b|master 2\b|\b3a\b/,
  },
  "stage/janvier-2027": {
    type: "stage",
    slug: "janvier-2027",
    name: "Stage janvier 2027",
    pattern: new RegExp(`${EARLY_2027.source}|\\bstage 2027\\b|\\b2027\\b.{0,20}\\bstage\\b|\\bstage\\b.{0,20}\\b2027\\b`),
  },
  // Pas de « 2027 » seul : « alternance 2026-2027 » désigne l'année
  // scolaire commencée en septembre, pas une rentrée décalée.
  "alternance/janvier-2027": {
    type: "alternance",
    slug: "janvier-2027",
    name: "Alternance janvier 2027",
    pattern: new RegExp(`${EARLY_2027.source}|rentree (decalee|de janvier|de fevrier|de mars|en janvier|en fevrier|en mars)`),
  },
};

const byRecent = (a: PublicOfferRow, b: PublicOfferRow) => b.published_at.localeCompare(a.published_at) || a.id.localeCompare(b.id);

// Plus récentes d'abord, mais une seule offre par entreprise et intitulé en
// tête de liste : un organisme qui publie 25 fois la même annonce (une par
// lieu) ne remplit pas la première page. Les autres suivent, rien n'est retiré.
function diverseFirst(rows: PublicOfferRow[]): PublicOfferRow[] {
  const sorted = [...rows].sort(byRecent);
  const seen = new Set<string>();
  const first: PublicOfferRow[] = [];
  const rest: PublicOfferRow[] = [];
  for (const row of sorted) {
    const key = `${row.company.trim().toLowerCase()}|${normalizeTitle(row.title)}`;
    (seen.has(key) ? rest : first).push(row);
    seen.add(key);
  }
  return [...first, ...rest];
}

function periodsOf(type: ContractType): PeriodKey[] {
  return (Object.keys(OFFER_PERIODS) as PeriodKey[]).filter((key) => OFFER_PERIODS[key].type === type);
}

// Pages par période dont relève une offre (lien depuis sa fiche).
export function periodsOfOffer(offer: { title: string; contract_type: string }): PeriodKey[] {
  if (offer.contract_type !== "alternance" && offer.contract_type !== "stage") return [];
  const title = normalizeTitle(offer.title);
  return periodsOf(offer.contract_type as ContractType).filter((key) => OFFER_PERIODS[key].pattern.test(title));
}

// Début annoncé dans le texte de l'annonce (30/12) : « stage de 6 mois à
// partir de janvier 2027 ». Un verbe de démarrage juste avant le mois, dans la
// même phrase, et jamais une autre année. « dès » est repéré avec son accent :
// « des candidatures en janvier » n'est pas une date de début.
const STARTS_EARLY =
  /\b(a partir d[eu]|a compter d[eu]|debut|debutant|demarrage|demarrant|demarre|commencant|commence|date de debut|prise de poste)\b[^.\n]{0,30}\b(janvier|fevrier)\b(?!\s*(20)?(1\d|2[0-689])\b)/;

export function startsEarly2027(description: string | null | undefined): boolean {
  return STARTS_EARLY.test((description ?? "").normalize("NFC").replace(/(^|[^\p{L}])dès(?!\p{L})/giu, "$1debut").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
}

// Stages (~550 offres le 30/12) : lignes complètes, plus les descriptions qui parlent de janvier ou février. Alternance (~15 000) : d'abord
// id + intitulé, puis le détail des seules offres retenues.
const cachedPeriodOffers = unstable_cache(
  async (type: ContractType): Promise<Partial<Record<PeriodKey, PublicOfferRow[]>>> => {
    const supabase = createCatalogClient();
    const keys = periodsOf(type);
    const matches = (row: { id: string; title: string }) => periodsOfOffer({ title: row.title, contract_type: type });
    let rows: PublicOfferRow[];
    const early = new Set<string>();
    if (type === "stage") {
      rows = await fetchAllRowsByIdCursor<PublicOfferRow>((afterId, limit) => {
        let query = supabase.from("offers").select(PUBLIC_OFFER_COLUMNS).eq("is_active", true).eq("contract_type", type);
        if (afterId) query = query.gt("id", afterId);
        return query.order("id").limit(limit);
      });
      const texts = await fetchAllRowsByIdCursor<{ id: string; description: string | null }>((afterId, limit) => {
        let query = supabase
          .from("offers")
          .select("id, description")
          .eq("is_active", true)
          .eq("contract_type", type)
          .or("description.ilike.%janvier%,description.ilike.%février%,description.ilike.%fevrier%");
        if (afterId) query = query.gt("id", afterId);
        return query.order("id").limit(limit);
      });
      for (const row of texts) if (startsEarly2027(row.description)) early.add(row.id);
    } else {
      const titles = await fetchAllRowsByIdCursor<{ id: string; title: string }>((afterId, limit) => {
        let query = supabase.from("offers").select("id, title").eq("is_active", true).eq("contract_type", type);
        if (afterId) query = query.gt("id", afterId);
        return query.order("id").limit(limit);
      });
      const ids = titles.filter((row) => matches(row).length > 0).map((row) => row.id);
      rows = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await supabase.from("offers").select(PUBLIC_OFFER_COLUMNS).in("id", ids.slice(i, i + 200));
        if (error) throw new Error(error.message);
        rows.push(...((data ?? []) as PublicOfferRow[]));
      }
    }
    const result: Partial<Record<PeriodKey, PublicOfferRow[]>> = {};
    for (const key of keys) result[key] = diverseFirst(rows.filter((row) => matches(row).includes(key) || (key === "stage/janvier-2027" && early.has(row.id))));
    return result;
  },
  ["offer-period-offers-v5"],
  { revalidate: 3600 },
);

export async function getPeriodOffers(key: PeriodKey): Promise<PublicOfferRow[]> {
  return (await cachedPeriodOffers(OFFER_PERIODS[key].type))[key] ?? [];
}
