import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify, titleCase } from "@/lib/offers/segments";
import { cityPoint, type CityPoint } from "@/lib/schoolStage/geo";
import { SCHOOL_SECTORS, toCompanies, type SchoolSector } from "@/lib/schoolStage/companies";
import type { SchoolStageLevel } from "@/types/database";

// Paquet des élèves (18/11, Nathan : « l'onboarding de base, juste au lieu
// des offres d'alternance, des offres de stage de 3e… et on les fait
// payer »). Deux sources, rangées dans offers (contract_type stage_scolaire)
// pour passer par le même swipe, les mêmes favoris et le même paywall :
// 1. 1élève1stage : vraies offres de 3e et de seconde de la plateforme de
//    l'État (licence Etalab 2.0 : source citée sur chaque offre). On postule
//    là-bas, avec ÉduConnect : Stageio prépare la lettre et ouvre l'offre.
// 2. Annuaire des entreprises : entreprises proches sans offre publiée,
//    présentées comme « candidature spontanée » (jamais comme une offre).
// Rafraîchi à la demande, par ville et par classe, gardé 12 h.

const E1S = "https://1eleve1stage.education.gouv.fr";
const ANNUAIRE = "https://recherche-entreprises.api.gouv.fr";
const RADIUS_KM = 25;
const QUALITY = 70;

export type E1SOffer = {
  id: number;
  title?: string;
  description?: string;
  employer_name?: string;
  link?: string;
  city?: string;
  lat?: number | null;
  lon?: number | null;
  date_start?: string;
  date_end?: string;
  sector?: string;
  fits_for_seconde?: boolean;
  fits_for_troisieme_or_quatrieme?: boolean;
  available_weeks_count?: string;
  can_read_employer_name?: boolean;
};

// grade_id de 1élève1stage (lus sur la plateforme le 18/11) : 1 seconde, 2 troisième.
const GRADE: Partial<Record<SchoolStageLevel, number>> = { seconde: 1, "3e": 2 };

// Secteurs choisis à l'onboarding (liste SECTORS) → secteurs de l'annuaire.
const SECTOR_MAP: Record<string, string> = {
  Commerce: "commerce",
  Distribution: "commerce",
  "Grande distribution": "commerce",
  Mode: "commerce",
  Restauration: "restauration",
  "Restauration collective": "restauration",
  "Boulangerie et pâtisserie": "boulangerie",
  Santé: "sante",
  Pharmacie: "sante",
  Kinésithérapie: "sante",
  Coiffure: "beaute",
  "Beauté et esthétique": "beaute",
  Automobile: "auto",
  Mécanique: "auto",
  BTP: "batiment",
  Électricité: "batiment",
  "Plomberie et chauffage": "batiment",
  "Menuiserie et ébénisterie": "batiment",
  Artisanat: "batiment",
  Informatique: "informatique",
  Data: "informatique",
  "Jeux vidéo": "informatique",
  Cybersécurité: "informatique",
  Communication: "communication",
  Marketing: "communication",
  Publicité: "communication",
  "Juridique et droit": "droit",
  Comptabilité: "droit",
  Notariat: "droit",
  Architecture: "architecture",
  Banque: "banque",
  Assurance: "banque",
  Finance: "banque",
  Immobilier: "immobilier",
  Hôtellerie: "hotellerie",
  "Petite enfance": "enfance",
  Sport: "sport",
  Paysagisme: "nature",
  Horticulture: "nature",
};
const DEFAULT_SECTORS = ["commerce", "restauration", "sante", "informatique"];

export function schoolSectorsFor(profileSectors: string[]): SchoolSector[] {
  const ids = [...new Set(profileSectors.map((s) => SECTOR_MAP[s]).filter(Boolean))];
  return (ids.length > 0 ? ids : DEFAULT_SECTORS).slice(0, 4).map((id) => SCHOOL_SECTORS.find((s) => s.id === id)!).filter(Boolean);
}

export type SchoolOfferRow = {
  source: "1eleve1stage" | "annuaire_entreprises";
  external_id: string;
  title: string;
  company: string;
  location: string;
  contract_type: "stage_scolaire";
  sector: string | null;
  description: string;
  duration: string | null;
  apply_url: string | null;
  source_url: string | null;
  school_levels: string[];
  quality_score: number;
  is_active: boolean;
};

/**
 * « 75 - Paris ». Le département est celui de l'offre, pas celui de l'élève
 * (30/12 : « 92 - Paris », « 76 - Honfleur » pour des offres vues d'abord par
 * un élève du département voisin). Inconnu : la ville seule.
 */
function place(city: string | null | undefined, point: CityPoint, departement: string | null): string {
  // Même ville que l'élève : son département est le bon.
  if (!departement && city?.trim() && slugify(city) === slugify(point.label)) departement = point.departement;
  if (city?.trim()) return departement ? `${departement} - ${titleCase(city.trim().toLowerCase())}` : titleCase(city.trim().toLowerCase());
  return point.departement ? `${point.departement} - ${point.label}` : point.label;
}

/**
 * L'offre est-elle vraiment dans le rayon annoncé ? 1élève1stage filtre déjà
 * par distance, mais place au centre de Paris les offres dont il n'a pas
 * reconnu l'adresse (30/12 : cinq offres de Grenoble, ville « 38926 », en tête
 * de la page Paris). Sans nom de ville ni coordonnées, on ne la dit pas locale.
 */
export function isLocalE1S(o: E1SOffer, point: { lat: number; lon: number }): boolean {
  if (!/\p{L}{2}/u.test(o.city ?? "")) return false;
  if (typeof o.lat !== "number" || typeof o.lon !== "number") return false;
  // Demi-kilomètre de marge : leur calcul (ellipsoïde) et le nôtre (sphère) diffèrent un peu.
  return distanceKm(point, { lat: o.lat, lon: o.lon }) <= RADIUS_KM + 0.5;
}

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Département d'une adresse de l'annuaire (« … 75009 Paris »). Corse : 2A ou 2B selon le code postal. */
export function departementOfAddress(address: string): string | null {
  const postal = address.match(/\b(\d{5})\b(?!.*\b\d{5}\b)/)?.[1];
  if (!postal) return null;
  if (postal.startsWith("20")) return Number(postal) < 20200 ? "2A" : "2B";
  return postal.startsWith("97") || postal.startsWith("98") ? postal.slice(0, 3) : postal.slice(0, 2);
}

// Département d'un point : découpage officiel des communes (geo.api.gouv.fr,
// gratuit, sans clé), gardé 30 jours.
const departementAt = unstable_cache(
  async (lat: string, lon: string): Promise<string | null> => {
    const res = await fetch(`https://geo.api.gouv.fr/communes?lat=${lat}&lon=${lon}&fields=codeDepartement&format=json`, { signal: AbortSignal.timeout(5_000) });
    if (!res.ok) throw new Error(`communes : HTTP ${res.status}`);
    return ((await res.json()) as { codeDepartement?: string }[])[0]?.codeDepartement ?? null;
  },
  ["school-offer-departement-v1"],
  { revalidate: 30 * 86_400 },
);

/** Département de chaque ville de la liste, une seule question par ville ; absent si le service ne répond pas. */
async function departementsOf(offers: E1SOffer[]): Promise<Map<string, string>> {
  const cities = new Map<string, E1SOffer>();
  for (const o of offers) if (o.city && !cities.has(o.city)) cities.set(o.city, o);
  const found = new Map<string, string>();
  const list = [...cities.entries()];
  for (let i = 0; i < list.length; i += 15) {
    await Promise.all(
      list.slice(i, i + 15).map(async ([city, o]) => {
        const code = await departementAt(o.lat!.toFixed(4), o.lon!.toFixed(4)).catch(() => null);
        if (code) found.set(city, code);
      }),
    );
  }
  return found;
}

/** Offre 1élève1stage → ligne offers. null si l'offre ne sert à aucune des classes suivies. */
export function e1sToRow(o: E1SOffer, point: CityPoint, departement: string | null = null): SchoolOfferRow | null {
  const levels = [...(o.fits_for_troisieme_or_quatrieme ? ["3e"] : []), ...(o.fits_for_seconde ? ["seconde"] : [])];
  if (!o.id || !o.title?.trim() || levels.length === 0) return null;
  const company = (o.can_read_employer_name !== false && o.employer_name?.trim()) || "Structure d'accueil";
  const dates = o.date_start && o.date_end ? `du ${o.date_start} au ${o.date_end}` : null;
  const link = o.link ? `${E1S}${o.link.split("?")[0]}` : null;
  return {
    source: "1eleve1stage",
    external_id: String(o.id),
    title: o.title.trim().charAt(0).toUpperCase() + o.title.trim().slice(1),
    company,
    location: place(o.city, point, departement),
    contract_type: "stage_scolaire",
    sector: o.sector?.trim() || null,
    description: `${(o.description ?? "").replace(/\r/g, "").trim()}\n\nOffre publiée sur 1élève1stage, la plateforme du ministère de l'Éducation nationale. Pour postuler, tu valides ta candidature sur 1élève1stage avec ton compte ÉduConnect : Stageio te prépare ta lettre.`.trim(),
    duration: [o.available_weeks_count, dates].filter(Boolean).join(", ") || null,
    apply_url: link,
    source_url: link,
    school_levels: levels,
    quality_score: QUALITY,
    is_active: true,
  };
}

export async function fetchE1S(point: CityPoint, grade: number): Promise<E1SOffer[]> {
  const out: E1SOffer[] = [];
  for (let page = 1; page <= 4; page++) {
    const url = `${E1S}/offres-de-stage.json?latitude=${point.lat}&longitude=${point.lon}&radius=${RADIUS_KM * 1000}&grade_id=${grade}&page=${page}`;
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`1élève1stage : HTTP ${res.status}`);
    const data = (await res.json()) as { internshipOffers?: E1SOffer[]; pageLinks?: { nextPage?: number | null } };
    out.push(...(data.internshipOffers ?? []).filter((o) => isLocalE1S(o, point)));
    if (!data.pageLinks?.nextPage) break;
  }
  return out;
}

async function fetchCompanies(point: CityPoint, sector: SchoolSector): Promise<SchoolOfferRow[]> {
  const params = new URLSearchParams({
    activite_principale: Object.keys(sector.naf).join(","),
    etat_administratif: "A",
    minimal: "true",
    include: "matching_etablissements",
    per_page: "25",
  });
  const res = await fetch(`${ANNUAIRE}/near_point?${params}&lat=${point.lat}&long=${point.lon}&radius=8`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`annuaire des entreprises : HTTP ${res.status}`);
  const data = (await res.json()) as { results?: Parameters<typeof toCompanies>[0] };
  return toCompanies(data.results ?? [], sector.naf)
    .slice(0, 15)
    .map((c) => ({
      source: "annuaire_entreprises" as const,
      external_id: c.siret,
      title: `Candidature spontanée · ${c.activity}`,
      company: c.name,
      location: place(c.city, point, departementOfAddress(c.address)),
      contract_type: "stage_scolaire" as const,
      sector: sector.label,
      description: `${c.name} n'a pas publié d'offre de stage : c'est une entreprise près de chez toi (${c.address}). Beaucoup de stages se trouvent comme ça, en demandant directement. Stageio te prépare une lettre de demande de stage à envoyer ou à déposer en main propre.\n\nSource : annuaire des entreprises (Insee), établissement ouvert avec des salariés.`,
      duration: null,
      apply_url: null,
      source_url: `https://annuaire-entreprises.data.gouv.fr/etablissement/${c.siret}`,
      school_levels: ["3e", "seconde", "premiere", "bac_pro"],
      quality_score: QUALITY - 10,
      is_active: true,
    }));
}

/** Enregistre les lignes : nouvelles insérées, déjà connues marquées « vues aujourd'hui ». */
async function store(rows: SchoolOfferRow[]): Promise<void> {
  if (rows.length === 0) return;
  const admin = createAdminClient();
  const now = new Date().toISOString();
  for (const source of ["1eleve1stage", "annuaire_entreprises"] as const) {
    const mine = rows.filter((r) => r.source === source);
    if (mine.length === 0) continue;
    const { data: known, error } = await admin.from("offers").select("external_id, location").eq("source", source).in("external_id", mine.map((r) => r.external_id));
    if (error) throw new Error(error.message);
    const knownIds = new Set((known ?? []).map((k) => k.external_id));
    const fresh = mine.filter((r) => !knownIds.has(r.external_id)).map((r) => ({ ...r, published_at: now, last_seen_at: now }));
    if (fresh.length > 0) {
      const { error: insErr } = await admin.from("offers").upsert(fresh as never, { onConflict: "source,external_id", ignoreDuplicates: true });
      if (insErr) throw new Error(insErr.message);
    }
    const seen = mine.filter((r) => knownIds.has(r.external_id)).map((r) => r.external_id);
    if (seen.length > 0) {
      await admin.from("offers").update({ last_seen_at: now, is_active: true }).eq("source", source).in("external_id", seen);
      // Lieu mal étiqueté par le passé : remis d'aplomb, sans jamais perdre un département connu.
      const stored = new Map((known ?? []).map((k) => [k.external_id, k.location]));
      const moved = new Map<string, string[]>();
      for (const r of mine) {
        const before = stored.get(r.external_id);
        if (before !== undefined && before !== r.location && /^\w{2,3} - /.test(r.location)) moved.set(r.location, [...(moved.get(r.location) ?? []), r.external_id]);
      }
      for (const [location, ids] of moved) await admin.from("offers").update({ location }).eq("source", source).in("external_id", ids);
    }
  }
}

const refreshNear = unstable_cache(
  async (pointKey: string, level: SchoolStageLevel, sectorIds: string): Promise<string[]> => {
    const point = JSON.parse(pointKey) as CityPoint;
    const grade = GRADE[level];
    const sectors = sectorIds.split(",").map((id) => SCHOOL_SECTORS.find((s) => s.id === id)).filter((s): s is SchoolSector => !!s);
    const tasks: Promise<SchoolOfferRow[]>[] = [
      ...(grade ? [fetchE1S(point, grade).then(async (list) => {
        const departements = await departementsOf(list);
        return list.map((o) => e1sToRow(o, point, departements.get(o.city ?? "") ?? null)).filter((r): r is SchoolOfferRow => !!r);
      })] : []),
      ...sectors.map((s) => fetchCompanies(point, s)),
    ];
    const settled = await Promise.allSettled(tasks);
    const rows = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    for (const r of settled) if (r.status === "rejected") console.error("stages scolaires : source indisponible", r.reason instanceof Error ? r.reason.message : r.reason);
    await store(rows);
    // Une source en panne : liste incomplète, le paquet reprend toutes les offres connues du département.
    return settled.some((r) => r.status === "rejected") ? [] : rows.map((r) => r.external_id);
  },
  ["school-offers-refresh-v3"],
  { revalidate: 12 * 3600 },
);

/**
 * Met à jour les offres scolaires autour de l'élève. Jamais bloquant pour le
 * paquet. nearIds : offres et entreprises trouvées dans le rayon, quel que
 * soit leur département (vide si les sources n'ont pas répondu).
 */
export async function refreshSchoolOffers(profile: { city: string | null; school_stage?: SchoolStageLevel | null; sectors: string[] }): Promise<{ point: CityPoint | null; nearIds: string[] }> {
  if (!profile.school_stage) return { point: null, nearIds: [] };
  const point = await cityPoint(profile.city);
  if (!point) return { point: null, nearIds: [] };
  const sectorIds = schoolSectorsFor(profile.sectors).map((s) => s.id).join(",");
  let nearIds: string[] = [];
  try {
    nearIds = await refreshNear(JSON.stringify({ ...point, lat: Number(point.lat.toFixed(3)), lon: Number(point.lon.toFixed(3)) }), profile.school_stage, sectorIds);
  } catch (err) {
    console.error("stages scolaires : mise à jour impossible", err instanceof Error ? err.message : err);
  }
  return { point, nearIds };
}
