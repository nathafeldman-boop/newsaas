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
