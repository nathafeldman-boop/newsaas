// Prix après remise, calculé comme Stripe : en centimes entiers, remise arrondie
// à l'unité supérieure à la moitié (9,99 € −50 % = 4,99 €, pas 5 € ; 20,79 € −50 % = 10,39 €).
// Avant, la page /paiement arrondissait en euros (5 € et 10,40 € sur le bouton)
// alors que Stripe affichait 4,99 € et 10,39 € : deux prix différents pour la même offre.

/** Total en centimes après remise de `percent` % sur `cents`. */
export function discountedCents(cents: number, percent: number): number {
  return cents - Math.round((cents * percent) / 100);
}

/** « 4,99 € », « 7,50 € », « 5 € » : même format que les autres prix de la page. */
export function centsText(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",").replace(",00", "")} €`;
}
