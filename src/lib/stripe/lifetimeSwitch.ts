import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe/client";
import { isAutoTier } from "@/lib/subscription/isPremium";
import type { Profile } from "@/types/database";

// Passage de l'abonnement à l'accès à vie (25/12) : paiement unique au prix de
// Noël, puis l'abonnement en cours est arrêté tout de suite. Jamais les deux.
export const LIFETIME_SWITCH_KIND = "passage_vie";

type SwitchFields = Pick<Profile, "subscription_status" | "stripe_subscription_id"> & Partial<Pick<Profile, "current_period_end" | "premium_tier" | "subscription_price_cents" | "subscription_interval">>;

/** L'abonnement à remplacer, ou null. Stageio Auto est exclu : l'accès à vie n'a pas l'envoi automatique. */
export function switchableSubscription(p: SwitchFields | null | undefined): string | null {
  if (!p?.stripe_subscription_id) return null;
  if (p.subscription_status !== "active" && p.subscription_status !== "trialing") return null;
  if (p.premium_tier || isAutoTier(p)) return null;
  return p.stripe_subscription_id;
}

/**
 * Après le paiement : arrête l'ancien abonnement, sans facture. Rejouable.
 * ok = false si l'arrêt a échoué : le webhook répond alors en erreur et Stripe
 * réessaie, sinon la personne serait prélevée une fois de trop.
 */
export async function stopReplacedSubscription(
  session: Pick<Stripe.Checkout.Session, "id" | "metadata" | "customer" | "payment_status">,
  subscriptions: Pick<Stripe["subscriptions"], "retrieve" | "cancel"> = getStripeClient().subscriptions,
): Promise<{ ok: boolean }> {
  const old = session.metadata?.kind === LIFETIME_SWITCH_KIND ? session.metadata.replace_subscription : null;
  if (!old || session.payment_status !== "paid") return { ok: true };
  try {
    const subscription = await subscriptions.retrieve(old);
    const idOf = (c: string | { id: string } | null) => (typeof c === "string" ? c : (c?.id ?? null));
    if (idOf(subscription.customer) !== idOf(session.customer)) {
      console.error("lifetimeSwitch: abonnement d'un autre client, rien arrêté", { sessionId: session.id });
      return { ok: true };
    }
    if (subscription.status !== "canceled" && subscription.status !== "incomplete_expired") {
      await subscriptions.cancel(old, { prorate: false, invoice_now: false });
    }
    return { ok: true };
  } catch (err) {
    console.error("lifetimeSwitch: ancien abonnement non arrêté", err instanceof Error ? err.message : err, { sessionId: session.id });
    return { ok: false };
  }
}
