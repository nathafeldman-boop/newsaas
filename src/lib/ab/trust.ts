// Version « confiance » (22/12, Nathan : « j'aimerais que tu AB testes la
// version confiance »). La moitié des comptes voit, au moment de payer, le
// montant du jour et la suite sous le bouton, les avis remontés et « Nathan,
// créateur de Stageio » ; l'autre moitié garde la page d'avant. Même groupe
// partout : page des prix, /paiement (emails) et texte de la page Stripe.
// Tirage fixe par compte. On lit le 17e bit du hachage : le bit de poids
// faible est le même, à une constante près, que celui de l'offre de sortie
// (exitOffer.ts), les deux tests seraient alors confondus.
// Fichier sans import serveur.

export const TRUST_TEST = { start: Date.parse("2026-12-22T21:00:00Z") } as const;

export type TrustVariant = "confiance" | "avant";

export const TRUST_LABELS: Record<TrustVariant, string> = { avant: "A · page d'avant", confiance: "B · version confiance" };

export function trustVariant(userId: string): TrustVariant {
  const text = `trust-1:${userId.toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 16) & 1) === 1 ? "confiance" : "avant";
}
