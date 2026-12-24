import { normalizeCityKey, slugify, titleCase } from "@/lib/offers/segments";
import { departementFromLocation } from "@/lib/seo/departements";
import { cityPhrase } from "@/lib/seo/programmaticIndex";
import { SCHOOL_COORDINATES } from "@/lib/schoolStage/extraCities";
import type { Offer } from "@/types/database";

type NamedPath = { name: string; path: string };
const PAGES = {
  "3e": { name: "Stage de 3e", path: "/stage-de-3e" },
  seconde: { name: "Stage de seconde", path: "/stage-de-seconde" },
} as const;

/** Pages « stage scolaire » liées à une fiche : page nationale du niveau, puis ville si elle a une page. */
export function schoolOfferLinks(offer: Pick<Offer, "location" | "school_levels">): { national: NamedPath; city: NamedPath | null; all: NamedPath[] } {
  const levels = (["3e", "seconde"] as const).filter((l) => offer.school_levels?.includes(l));
  const pages = (levels.length > 0 ? levels : (["3e"] as const)).map((l) => PAGES[l]);
  const key = normalizeCityKey(offer.location);
  const slug = slugify(key);
  // Outre-mer exclu : Saint-Denis (974) n'est pas Saint-Denis (93).
  const overseas = (departementFromLocation(offer.location) ?? "").startsWith("97");
  const hasCity = !overseas && slug !== "la-defense" && Object.hasOwn(SCHOOL_COORDINATES, slug);
  const cities = hasCity ? pages.map((p) => ({ name: `${p.name} ${cityPhrase(titleCase(key))}`, path: `${p.path}/${slug}` })) : [];
  return { national: pages[0], city: cities[0] ?? null, all: [...cities, ...pages] };
}
