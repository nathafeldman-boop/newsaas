import { INDEXABLE_CONTRACT_CITY_MIN, getContractCitySegments, isJobContract, type JobContract } from "@/lib/offers/contractCitySegments";
import { CONTRACT_METIER_INDEXABLE_MIN, contractMetierPath, getContractMetierIndex } from "@/lib/offers/contractMetierSegments";
import { createPublicClient } from "@/lib/supabase/public";
import { isPlacementType } from "@/lib/offers/contractLabels";
import { PUBLIC_OFFER_COLUMNS, type PublicOfferRow } from "@/lib/offers/fetchPublicOffers";
import { normalizeCityKey, slugify, type CitySegment, type Segment } from "@/lib/offers/segments";
import { classifyFormations, classifyMetier, classifySpecialites } from "@/lib/seo/metiers";
import { cityPhrase, getProgrammaticIndex, type SegmentStats } from "@/lib/seo/programmaticIndex";
import { departementFromLocation, getDepartement, regionOfDepartement } from "@/lib/seo/departements";
import { departementPath, fetchOffersByIds } from "@/lib/seo/programmaticPage";
import { findCompanies, findCompany, getCompanyIndex } from "@/lib/seo/companyIndex";
import { schoolOfferLinks } from "@/lib/schoolStage/offerLinks";
import type { Offer } from "@/types/database";

const SIMILAR_OFFERS_LIMIT = 6;

export type ProgrammaticLink = { href: string; label: string; count: number };

export type OfferContextLinks = {
  city: CitySegment | null;
  sector: Segment | null;
  similar: PublicOfferRow[];
  // Pages /alternance/[metier], /alternance/[ville], /alternance/[metier]/[ville]
  // et département (métier × département, sinon département) dont relève
  // l'offre (seulement celles qui existent, >= 3 offres).
  programmatic: {
    metier: ProgrammaticLink | null;
    city: ProgrammaticLink | null;
    metierCity: ProgrammaticLink | null;
    departement: ProgrammaticLink | null;
    // Pages diplôme citées dans l'intitulé ("BTS MCO à Lyon", sinon "BTS MCO").
    formations: ProgrammaticLink[];
  };
  company: ProgrammaticLink | null;
  // Le segment le plus précis dont relève l'offre (métier × ville, sinon
  // métier × département, ville, métier en France) : chiffres propres à
  // Stageio affichés sur la fiche, à côté du texte de l'annonce d'origine.
  market: OfferMarket | null;
};

export type OfferMarket = {
  label: string;
  href: string;
  count: number;
  recent7d: number;
  salaryMedian: number | null;
  salaryN: number;
  // Autres entreprises du segment qui ont leur page (hors celle de l'offre).
  companies: ProgrammaticLink[];
};

async function getCompanyLink(offer: Offer): Promise<ProgrammaticLink | null> {
  const index = await getCompanyIndex();
  const entry = findCompany(index, offer.company);
  return entry ? { href: `/entreprises/${entry.slug}`, label: `Toutes les offres chez ${entry.label}`, count: entry.count } : null;
}

const TYPE_LABEL = { alternance: "Alternance", stage: "Stage" } as const;
const GENERIC_FORMATIONS = new Set(["bts", "cap", "bac-pro"]);

// Liens programmatiques + offres candidates pour "Offres similaires", de la
// plus proche à la plus large : même métier dans la ville, dans le
// département, même ville, même métier dans la région, même département,
// puis même métier en France (ids triés du plus récent).
type MarketSegment = { label: string; href: string; stats: SegmentStats };

async function getProgrammaticLinks(
  offer: Offer,
): Promise<{ links: OfferContextLinks["programmatic"]; similarIds: string[]; market: MarketSegment | null }> {
  // Pas de pages programmatiques pour les CDD/CDI.
  if (!isPlacementType(offer.contract_type)) {
    return { links: { metier: null, city: null, metierCity: null, departement: null, formations: [] }, similarIds: [], market: null };
  }
  const contractType = offer.contract_type;
  const index = await getProgrammaticIndex(contractType);
  const metier = classifyMetier(offer.title);
  const citySlug = slugify(normalizeCityKey(offer.location));
  const city = index.cities[citySlug];
  const typeLabel = TYPE_LABEL[contractType];
  const metierStats = metier ? index.metiers[metier.slug] : undefined;
  const comboStats = metier && city ? index.combos[`${metier.slug}/${city.slug}`] : undefined;
  const departement = getDepartement(city?.dep ?? departementFromLocation(offer.location) ?? "");
  const depMetierStats = departement && metier ? index.depCombos[`${metier.slug}/${departement.code}`] : undefined;
  const depStats = departement ? index.departements[departement.code] : undefined;
  const where = departement ? ` ${departement.phrase}` : "";
  const region = departement ? regionOfDepartement(departement.code) : undefined;
  const regionMetierStats = region && metier ? index.regionCombos[`${metier.slug}/${region.slug}`] : undefined;
  const similarIds = [
    ...new Set(
      [comboStats, depMetierStats, city, regionMetierStats, depStats, metierStats].flatMap((stats) => stats?.ids ?? []),
    ),
  ].filter((id) => id !== offer.id);
  // Spécialité d'abord (« préparateur en pharmacie »), puis le diplôme le
  // plus précis ("BTS MCO" avant "BTS", "CAP AEPE" avant "CAP").
  const formations = [
    ...classifySpecialites(offer.title),
    ...classifyFormations(offer.title).sort(
      (a, b) => Number(GENERIC_FORMATIONS.has(a.slug)) - Number(GENERIC_FORMATIONS.has(b.slug)),
    ),
  ]
    .map((formation) => {
      const combo = city ? index.combos[`${formation.slug}/${city.slug}`] : undefined;
      if (combo && city) {
        return { href: `/${contractType}/${formation.slug}/${city.slug}`, label: `${typeLabel} ${formation.label} ${cityPhrase(city.label)}`, count: combo.count };
      }
      const national = index.metiers[formation.slug];
      return national ? { href: `/${contractType}/${formation.slug}`, label: `${typeLabel} ${formation.label}`, count: national.count } : null;
    })
    .filter((link): link is ProgrammaticLink => link !== null)
    .slice(0, 2);
  const links: OfferContextLinks["programmatic"] = {
    metier: metier && metierStats
      ? { href: `/${contractType}/${metier.slug}`, label: `${typeLabel} ${metier.label}`, count: metierStats.count }
      : null,
    city: city ? { href: `/${contractType}/${city.slug}`, label: `${typeLabel} ${cityPhrase(city.label)}`, count: city.count } : null,
    metierCity: metier && city && comboStats
      ? { href: `/${contractType}/${metier.slug}/${city.slug}`, label: `${typeLabel} ${metier.label} ${cityPhrase(city.label)}`, count: comboStats.count }
      : null,
    departement: !departement
      ? null
      : depMetierStats
        ? { href: departementPath(contractType, departement.slug, metier!.slug), label: `${typeLabel} ${metier!.label}${where}`, count: depMetierStats.count }
        : depStats
          ? { href: departementPath(contractType, departement.slug, null), label: `${typeLabel}${where}`, count: depStats.count }
          : null,
    formations,
  };
  const market: MarketSegment | null =
    links.metierCity && comboStats
      ? { label: links.metierCity.label, href: links.metierCity.href, stats: comboStats }
      : links.departement && depMetierStats
        ? { label: links.departement.label, href: links.departement.href, stats: depMetierStats }
        : links.city && city
          ? { label: links.city.label, href: links.city.href, stats: city }
          : links.metier && metierStats
            ? { label: `${links.metier.label} en France`, href: links.metier.href, stats: metierStats }
            : null;
  return { links, similarIds, market };
}

async function buildMarket(offer: Offer, segment: MarketSegment | null): Promise<OfferMarket | null> {
  if (!segment) return null;
  const index = await getCompanyIndex();
  const own = findCompany(index, offer.company)?.slug;
  const companies = findCompanies(index, segment.stats.topCompanies.map((c) => c.name))
    .filter((c) => c.slug !== own)
    .slice(0, 4)
    .map((c) => ({ href: `/entreprises/${c.slug}`, label: c.label, count: c.count }));
  const { count, recent7d, salaryMedian, salaryN } = segment.stats;
  return { label: segment.label, href: segment.href, count, recent7d, salaryMedian, salaryN, companies };
}

// Maillage interne d'une fiche offre : sans ça, chaque fiche est une
// impasse (un seul lien "← Toutes les offres"), Google découvre les offres
// uniquement via le sitemap et les pages ville/secteur ne reçoivent aucun
// lien depuis les ~5 000 fiches. Best-effort : une erreur ici ne doit
// jamais empêcher l'affichage de la fiche elle-même.
const EMPTY_CONTEXT_LINKS: OfferContextLinks = { city: null, sector: null, similar: [], programmatic: { metier: null, city: null, metierCity: null, departement: null, formations: [] }, company: null, market: null };
// 6/12 : les segments ville/secteur (scan des 131k offres) ratent à froid et
// bloquaient la fiche jusqu'au timeout Vercel de 30 s (502 pour Google). La
// fiche n'attend plus le maillage plus de 5 s : sans liens, elle reste en 200.
const CONTEXT_LINKS_BUDGET_MS = 5_000;

// Offre expirée (9/12, Nathan) : redirection 301 vers la page catégorie la
// plus proche (métier dans la ville, puis département, ville, métier), pour
// que le trafic et les liens de l'ancienne fiche restent sur le site.
// CDI/CDD : page métier + ville, sinon métier, sinon ville. Seulement des
// pages indexables (>= 10 offres), pour ne pas viser une page qui va fermer.
async function closestJobPath(offer: Offer, type: JobContract): Promise<string | null> {
  const [index, cities] = await Promise.all([getContractMetierIndex(type), getContractCitySegments(type)]);
  const metier = offer.title ? classifyMetier(offer.title) : null;
  const cityKey = offer.location ? normalizeCityKey(offer.location) : "";
  const city = cityKey ? slugify(cityKey) : "";
  if (metier && city) {
    const combo = index.combos.find((c) => c.metier === metier.slug && c.city === city);
    if (combo && combo.count >= CONTRACT_METIER_INDEXABLE_MIN) return contractMetierPath(type, metier.slug, city);
  }
  if (metier) {
    const national = index.metiers.find((m) => m.metier === metier.slug);
    if (national && national.count >= CONTRACT_METIER_INDEXABLE_MIN) return contractMetierPath(type, metier.slug, null);
  }
  const segment = city ? cities.find((c) => c.slug === city) : undefined;
  return segment && segment.count >= INDEXABLE_CONTRACT_CITY_MIN ? `/offres/${type}/${segment.slug}` : null;
}

export async function closestCategoryPath(offer: Offer): Promise<string> {
  const type = offer.contract_type;
  if (type === "stage_scolaire") {
    const school = schoolOfferLinks(offer);
    return (school.city ?? school.national).path;
  }
  const fallback = `/offres/${type}`;
  try {
    if (isJobContract(type)) {
      return (await withinBudget("expired-redirect", closestJobPath(offer, type), null)) ?? fallback;
    }
    const result = await withinBudget("expired-redirect", getProgrammaticLinks(offer), null);
    const links = result?.links;
    const best = links && (links.metierCity ?? links.departement ?? links.city ?? links.metier);
    return best?.href ?? fallback;
  } catch {
    return fallback;
  }
}

const SOURCE_BUDGET_MS = 2_500;
async function withinBudget<T>(name: string, promise: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      console.warn(`offer context: ${name} > ${SOURCE_BUDGET_MS} ms`);
      resolve(fallback);
    }, SOURCE_BUDGET_MS);
  });
  try {
    return await Promise.race([promise.catch(() => fallback), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function getOfferContextLinks(offer: Offer): Promise<OfferContextLinks> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<OfferContextLinks>((resolve) => {
    timer = setTimeout(() => {
      console.error("getOfferContextLinks timeout", offer.id);
      resolve(EMPTY_CONTEXT_LINKS);
    }, CONTEXT_LINKS_BUDGET_MS);
  });
  try {
    return await Promise.race([computeOfferContextLinks(offer), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function computeOfferContextLinks(offer: Offer): Promise<OfferContextLinks> {
  try {
    // Chaque source a son propre délai : celle qui n'est pas en cache (scan
    // trop long) ne prive plus la fiche des autres liens.
    // 6/12 : plus de segments ville/secteur ici (scan des 131k offres qui ne
    // finit plus en 30 s : chaque fiche attendait puis relançait le scan). Le
    // lien ville vient de l'index programmatique.
    const citySegments: CitySegment[] = [];
    const sectorSegments: Segment[] = [];
    const [programmaticResult, company] = await Promise.all([
      withinBudget("programmatic", getProgrammaticLinks(offer), null),
      withinBudget("company", getCompanyLink(offer), null),
    ]);
    const { links: programmatic, similarIds, market: marketSegment } = programmaticResult ?? {
      links: EMPTY_CONTEXT_LINKS.programmatic,
      similarIds: [] as string[],
      market: null,
    };
    const market = await withinBudget("market", buildMarket(offer, marketSegment), null);
    const city = citySegments.find((segment) => segment.locations.includes(offer.location)) ?? null;
    const sector = offer.sector ? (sectorSegments.find((segment) => segment.label === offer.sector) ?? null) : null;

    const supabase = createPublicClient();
    const baseQuery = () =>
      supabase
        .from("offers")
        .select(PUBLIC_OFFER_COLUMNS)
        .eq("is_active", true)
        .eq("contract_type", offer.contract_type)
        .neq("id", offer.id)
        .order("published_at", { ascending: false })
        .limit(SIMILAR_OFFERS_LIMIT);

    // Même métier près de chez toi d'abord (voir getProgrammaticLinks), puis
    // même ville, puis même secteur. Marge sur le nombre d'ids : certaines
    // offres de l'index (recalculé toutes les heures) ont pu être retirées.
    let similar = (await fetchOffersByIds(similarIds.slice(0, SIMILAR_OFFERS_LIMIT * 2))).slice(0, SIMILAR_OFFERS_LIMIT);
    const fill = (rows: PublicOfferRow[]) => {
      const seen = new Set([offer.id, ...similar.map((o) => o.id)]);
      similar = [...similar, ...rows.filter((o) => !seen.has(o.id))].slice(0, SIMILAR_OFFERS_LIMIT);
    };
    if (similar.length < 3 && city) {
      const { data } = await baseQuery().in("location", city.locations);
      fill((data ?? []) as PublicOfferRow[]);
    }
    if (similar.length < 3 && offer.sector) {
      const { data } = await baseQuery().eq("sector", offer.sector);
      fill((data ?? []) as PublicOfferRow[]);
    }

    return { city, sector, similar, programmatic, company, market };
  } catch (err) {
    console.error("getOfferContextLinks failed", err);
    return EMPTY_CONTEXT_LINKS;
  }
}
