// Offre de sortie (12/12, Nathan : « en A/B test 50/50, dès qu'un utilisateur
// quitte la page de paiement, mets-lui une offre à 6,99 € la semaine ; je vais
// lui trouver un nom »). Pour la moitié des comptes (tirage fixe par compte,
// indépendant des autres tests), quand on revient de Stripe sans payer ou
// qu'on ferme la fenêtre de paiement, une offre Premium à 6,99 € par semaine
// s'affiche, sans engagement. L'autre moitié ne voit rien (comme avant).
// Fichier sans import serveur : lu aussi par le paywall (composant client).

export const EXIT_OFFER = {
  /** Nom choisi par Nathan (12/12). */
  name: "Offre Découverte",
  price: "6,99 €",
  priceId: "price_1UlrIORd6r34OMU6ykxx4kbl",
  start: Date.parse("2026-12-12T14:30:00Z"),
  shownEvent: "exit_offer_shown",
} as const;

export type ExitOfferVariant = "offre" | "rien";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function exitOfferVariant(userId: string): ExitOfferVariant {
  return hash(`exit-offer-1:${userId.toLowerCase()}`) % 2 === 0 ? "offre" : "rien";
}
