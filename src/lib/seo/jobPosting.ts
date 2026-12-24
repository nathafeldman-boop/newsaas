import type { Offer } from "@/types/database";
import { stagePeriod } from "@/lib/seo/cleanJobTitle";

// Google for Jobs exige la description COMPLÈTE du poste dans le JSON-LD et
// sur la page. Adzuna ne fournit qu'un extrait (~500 caractères coupé par
// "…") : un JobPosting tronqué enfreint les consignes (risque d'action
// manuelle sur les données structurées de tout le site). On ne le publie
// donc que pour les offres dont on a le texte intégral (France Travail,
// saisie manuelle) -- voir l'audit SEO du 06/10.
// Employeur masqué (France Travail « Entreprise non communiquée »,
// 1élève1stage « Structure d'accueil ») : Google demande alors la valeur
// « confidential » dans hiringOrganization.name (doc JobPosting, 24/12).
export const UNNAMED_EMPLOYER = /non communiqu|confidenti|^structure d['’]accueil$|^\s*$/i;

export function hiringOrganizationName(company: string): string {
  return UNNAMED_EMPLOYER.test(company) ? "confidential" : company;
}

// 1élève1stage : « Non renseigné » et la phrase ajoutée par Stageio ne sont
// pas une description de poste.
export function ownDescription(description: string): string {
  return description
    .replace(/Offre publiée sur 1élève1stage[\s\S]*$/, "")
    .replace(/^\s*Non renseigné\s*/i, "")
    .trim();
}

/** Stage dont la dernière semaine est passée : plus rien à pourvoir. */
export function isStageOver(duration: string | null | undefined, now = Date.now()): boolean {
  const period = stagePeriod(duration);
  return period !== null && period.end.getTime() < now;
}

// « Mensuel de 774.0 Euros à 1801.0 Euros » (France Travail) seulement : le
// texte libre qui suit (« De 12.31 à 13 € par heure ») donnait 13 € par mois.
const PER_MONTH = { HOUR: 151.67, MONTH: 1, YEAR: 1 / 12 } as const;
export function jobBaseSalary(salary: string | null | undefined) {
  const m = salary?.match(/^(Mensuel|Annuel|Horaire) de (\d+(?:\.\d+)?) Euros(?: à (\d+(?:\.\d+)?) Euros)?/);
  if (!m) return undefined;
  const unitText = m[1] === "Horaire" ? "HOUR" : m[1] === "Annuel" ? "YEAR" : "MONTH";
  const min = Number(m[2]);
  const max = m[3] ? Number(m[3]) : min;
  const plausible = (n: number) => n * PER_MONTH[unitText] >= 300 && n * PER_MONTH[unitText] <= 10_000;
  if (!plausible(min) || !plausible(max) || max < min) return undefined;
  const value =
    max > min
      ? { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitText }
      : { "@type": "QuantitativeValue", value: min, unitText };
  return { "@type": "MonetaryAmount", currency: "EUR", value };
}

export function isJobPostingEligible(
  offer: Pick<Offer, "source" | "description"> & { duration?: string | null },
): boolean {
  if (offer.source === "adzuna" || offer.source === "demo") return false;
  // « X n'a pas publié d'offre de stage » : Google interdit JobPosting sur une
  // page sans offre (« fake or non-existent jobs »), sous peine d'action manuelle.
  if (offer.source === "annuaire_entreprises") return false;
  if (isStageOver(offer.duration)) return false;
  const description = ownDescription(offer.description);
  if (/(…|\.\.\.)$/.test(description)) return false;
  return description.length >= 200;
}

// Fiches « seo » : jamais revues après l'import. Passé 10 jours, on ne peut
// plus affirmer à Google que l'offre est ouverte.
const SEO_UNVERIFIED_DAYS = 10;
export function isUnverifiedSeoOffer(offer: Pick<Offer, "seo_only" | "last_seen_at">, now = Date.now()): boolean {
  return offer.seo_only === true && now - Date.parse(offer.last_seen_at) > SEO_UNVERIFIED_DAYS * 86_400_000;
}
