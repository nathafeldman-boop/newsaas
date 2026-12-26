import { unstable_cache } from "next/cache";
import { departementFromLocation, learnCityDepartements, regionOfDepartement } from "@/lib/seo/departements";
import { classifyMetier } from "@/lib/seo/metiers";
import { isTrainingAd } from "@/lib/seo/schools";
import { createCatalogClient } from "@/lib/supabase/catalog";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";

// Étude « qui publie les annonces d'alternance ? » : part des annonces
// publiées par une école ou un organisme de formation (isTrainingAd).
// Chiffres du catalogue réel, recalculés une fois par jour.
export type StudyRow = {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  is_school_ad?: boolean | null;
};
export type StudyLine = { slug: string; label: string; total: number; school: number; pct: number };
export type SchoolAdsStudy = {
  generatedAt: string;
  total: number;
  school: number;
  pct: number;
  /** Écoles et organismes différents repérés par leur nom. */
  advertisers: number;
  /** Part des annonces d'écoles publiées par les 10 plus gros annonceurs. */
  top10Pct: number;
  metiers: StudyLine[];
  regions: StudyLine[];
};

const MIN_ADS_PER_LINE = 50;
const HIDDEN_NAME = /non communiqu|confidentiel/i;
const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

export function buildSchoolAdsStudy(rows: StudyRow[], now = Date.now()): SchoolAdsStudy {
  const learned = learnCityDepartements(rows.map((r) => r.location ?? ""));
  const metiers = new Map<string, StudyLine>();
  const regions = new Map<string, StudyLine>();
  const advertisers = new Map<string, number>();
  let school = 0;
  const count = (map: Map<string, StudyLine>, slug: string, label: string, isSchool: boolean) => {
    const line = map.get(slug) ?? { slug, label, total: 0, school: 0, pct: 0 };
    line.total += 1;
    if (isSchool) line.school += 1;
    map.set(slug, line);
  };
  for (const row of rows) {
    const company = (row.company ?? "").trim();
    // Annonceur masqué : jamais compté comme une école. Le repérage par le
    // texte s'y trompe trop (26/12 : 309 annonces d'un vrai employeur sur 389).
    const isSchool = Boolean(company) && !HIDDEN_NAME.test(company) && isTrainingAd({ company, is_school_ad: row.is_school_ad });
    if (isSchool) {
      school += 1;
      advertisers.set(company.toLowerCase(), (advertisers.get(company.toLowerCase()) ?? 0) + 1);
    }
    const metier = classifyMetier(row.title);
    if (metier) count(metiers, metier.slug, metier.label, isSchool);
    const dep = row.location ? departementFromLocation(row.location, learned) : null;
    const region = dep ? regionOfDepartement(dep) : undefined;
    if (region) count(regions, region.slug, region.name, isSchool);
  }
  const lines = (map: Map<string, StudyLine>) =>
    [...map.values()]
      .filter((l) => l.total >= MIN_ADS_PER_LINE)
      .map((l) => ({ ...l, pct: pct(l.school, l.total) }))
      .sort((a, b) => b.pct - a.pct || b.total - a.total);
  const top10 = [...advertisers.values()].sort((a, b) => b - a).slice(0, 10).reduce((sum, n) => sum + n, 0);
  return {
    generatedAt: new Date(now).toISOString(),
    total: rows.length,
    school,
    pct: pct(school, rows.length),
    advertisers: advertisers.size,
    top10Pct: pct(top10, school),
    metiers: lines(metiers),
    regions: lines(regions),
  };
}

export const getSchoolAdsStudy = unstable_cache(
  async (): Promise<SchoolAdsStudy> => {
    const supabase = createCatalogClient();
    const rows = await fetchAllRowsByIdCursor<StudyRow>((afterId, limit) => {
      let query = supabase.from("offers").select("id, title, company, location, is_school_ad").eq("is_active", true).eq("contract_type", "alternance");
      if (afterId) query = query.gt("id", afterId);
      return query.order("id").limit(limit);
    });
    return buildSchoolAdsStudy(rows);
  },
  ["school-ads-study-v1"],
  { revalidate: 86_400 },
);
