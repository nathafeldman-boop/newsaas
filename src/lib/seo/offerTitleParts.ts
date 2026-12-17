// Titre Google des fiches offres (12/12, Nathan : « on commence par les titres
// SEO »). Search Console, 28 jours : les fiches en position 5 à 7 font 0 à 1 %
// de clics. Deux changements :
// - « (H/F) », « F/H »… retirés : 98 % des offres l'ont, Google coupe le titre
//   autour de 60 caractères et c'est la ville ou l'entreprise qui disparaît ;
// - stages scolaires : « Stage de 3e » / « Stage de seconde » (les mots des
//   recherches : « stage 3ème », « mon stage de 3ème », « stage de 2nde »)
//   au lieu de « Stage scolaire ».

const GENDER_MARK = /\s*[([]?\s*\b(?:h\s*\/\s*f\s*\/\s*x|f\s*\/\s*h\s*\/\s*x|h\s*\/\s*f|f\s*\/\s*h)\b\s*[)\]]?/gi;

/** Intitulé sans la mention H/F, sans tiret ni espace orphelin en fin. */
export function stripGenderMark(title: string): string {
  const cleaned = title
    .replace(GENDER_MARK, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s\-–,:/]+$/, "")
    .trim();
  return cleaned || title.trim();
}

/**
 * Intitulé coupé par la source (« …en gestion d'entrep... ») : on retire le mot
 * tronqué et les points de suspension, pour que Google n'affiche pas un titre
 * qui finit au milieu d'un mot. Inchangé s'il n'y a pas de coupure ou s'il
 * ne resterait presque rien.
 */
export function trimTruncatedTitle(title: string): string {
  const match = title.match(/^(.*?)\s*(?:\.{3}|…)\s*$/);
  if (!match) return title;
  const head = match[1];
  const lastSpace = head.lastIndexOf(" ");
  const cleaned = (lastSpace > 12 ? head.slice(0, lastSpace) : head).replace(/[\s,;:\-–/]+$/, "").trim();
  return cleaned.length >= 12 ? cleaned : title;
}

/** Libellé du stage scolaire d'après les niveaux de l'offre. */
export function schoolStageLabel(levels: string[] | null | undefined): string {
  const set = new Set(levels ?? []);
  const third = set.has("3e");
  const second = set.has("seconde");
  if (third && second) return "Stage de 3e ou de seconde";
  if (third) return "Stage de 3e";
  if (second) return "Stage de seconde";
  return "Stage d'observation";
}

/** « Publiée le 8 déc. 2026 » : la fraîcheur, que les chercheurs d'emploi regardent en premier dans Google. null sans date valide ni date future. */
export function publishedLabel(iso: string | null | undefined, now: number = Date.now()): string | null {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t) || t > now + 86_400_000) return null;
  const date = new Date(t).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" });
  return `Publiée le ${date}.`;
}

/**
 * Type de contrat au sens de schema.org / Google for Jobs (JobPosting.employmentType).
 * Avant le 12/12, tout ce qui n'était pas une alternance était déclaré « INTERN »,
 * CDI et CDD compris (près de 100 000 offres) : les filtres « temps plein » de
 * Google ne pouvaient pas les montrer.
 */
export function jobEmploymentType(contract: string): "FULL_TIME" | "TEMPORARY" | "INTERN" | "OTHER" {
  if (contract === "cdi") return "FULL_TIME";
  if (contract === "cdd") return "TEMPORARY";
  if (contract === "stage" || contract === "stage_scolaire") return "INTERN";
  return "OTHER";
}
