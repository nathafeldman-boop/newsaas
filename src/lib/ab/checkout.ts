// Test A/B du paiement (10/12, Nathan : « intègre le paiement Stripe dans
// l'app, comme sur Whop ») : la moitié des comptes paie dans une fenêtre
// par-dessus la page des prix (Stripe Embedded Checkout), l'autre moitié est
// redirigée vers la page Stripe hébergée, comme avant. Le groupe dépend
// seulement de l'identifiant du compte : il ne change jamais. Sans clé
// publique Stripe (NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY), tout le monde garde
// la redirection : les paiements ne cassent jamais.

export type CheckoutVariant = "embedded" | "hosted";

/** Groupe du compte : dernier octet de l'identifiant, pair = fenêtre intégrée. */
export function checkoutVariant(userId: string): CheckoutVariant {
  const last = parseInt(userId.replace(/-/g, "").slice(-2), 16);
  return Number.isFinite(last) && last % 2 === 0 ? "embedded" : "hosted";
}

// 13/12 (Nathan : « remets la page Stripe normale, comme quand on avait des
// paiements ») : test arrêté, tout le monde paie sur la page Stripe hébergée.
// Pour relancer le test, passer EMBEDDED_TEST_ON à true.
const EMBEDDED_TEST_ON = false;

export function embeddedCheckoutEnabled(userId: string, publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY): boolean {
  if (!EMBEDDED_TEST_ON) return false;
  return !!publishableKey?.trim() && checkoutVariant(userId) === "embedded";
}
