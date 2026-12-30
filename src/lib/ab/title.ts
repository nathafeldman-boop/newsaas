// Titre de la page des prix (30/12). La plupart de ceux qui ouvrent le paiement
// repartent sans essayer de carte : on teste un titre qui dit ce que Stageio
// change (« de la recherche à tes candidatures ») contre le nombre d'offres.
// Seuls le titre et la phrase dessous changent : mêmes prix, même page.
// Tirage fixe par compte, 18e bit d'un hachage à part : indépendant du test
// « confiance » (trust.ts). Fichier sans import serveur.

export const TITLE_TEST = { start: Date.parse("2026-12-30T16:00:00Z") } as const;

export type TitleVariant = "offres" | "candidatures";

export const TITLE_LABELS: Record<TitleVariant, string> = { offres: "A · nombre d'offres", candidatures: "B · passe aux candidatures" };

export function titleVariant(userId: string): TitleVariant {
  const text = `title-1:${userId.toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 17) & 1) === 1 ? "candidatures" : "offres";
}

/** Titre et phrase de la version B. offers : « 120 offres pour toi à Lyon », ou null si on n'en a pas assez. */
export function candidaturesCopy(offers: string | null): { title: string; text: string } {
  return {
    title: "Passe de la recherche à tes candidatures",
    text: `${offers ? `${offers}. ` : ""}Tu choisis une offre, Stageio prépare ta lettre, tu la relis et tu postules.`,
  };
}
