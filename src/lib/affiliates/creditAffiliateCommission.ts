import type Stripe from "stripe";
import { EXIT_OFFER } from "@/lib/ab/exitOffer";
import { NOEL3_LIFETIME_PRICE_ID, NOEL3_LIFETIME_PRICE_ID_56 } from "@/lib/campaigns/noel3Offer";
import { LIFETIME_PROMO, PREVIOUS_DEC9_WELCOME_PRICE_IDS, PREVIOUS_DEC_WELCOME_PRICE_IDS, WELCOME_PRICE_IDS_B, PREVIOUS_30_PRICE_IDS, PREVIOUS_60_PRICE_IDS, PREVIOUS_70_PRICE_IDS, premiumMonthlyPriceIds, premiumQuarterlyPriceIds, REGULAR_PRICE_IDS, WELCOME_PRICE_IDS } from "@/lib/pricing/plans";
import { createAdminClient } from "@/lib/supabase/admin";

// 50% sur mensuel et à vie (formule hebdomadaire retirée le 26/09, voir
// premium/actions.ts). Éligibilité décidée en comparant directement l'ID de
// Price Stripe de la facture aux mêmes variables d'env qui pilotent déjà le
// checkout (STRIPE_PRICE_ID / STRIPE_PRICE_ID_LIFETIME) -- plus fiable qu'un
// "recurring.interval", qui n'est de toute façon pas présent sur la ligne de
// facture sans expansion Stripe explicite côté webhook (et absent par
// nature sur un paiement unique). L'achat à vie génère une vraie Facture
// Stripe via invoice_creation (voir premium/actions.ts) : il arrive donc ici
// exactement comme n'importe quel renouvellement mensuel.
const COMMISSION_RATE = 0.5;

function planLabelForPriceId(priceId: string | null): "week" | "month" | "quarter" | "lifetime" | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_ID_WEEKLY?.trim() || priceId === EXIT_OFFER.priceId) return "week";
  // Tous les prix du mensuel Premium, ceux du test de prix du 29/10 compris.
  if (priceId === process.env.STRIPE_PRICE_ID?.trim() || premiumMonthlyPriceIds().includes(priceId)) return "month";
  // Trimestriel (26/11).
  if (premiumQuarterlyPriceIds().includes(priceId)) return "quarter";
  if (
    // Prix de bienvenue à vie (40 €), puis la variable d'environnement (même prix, ou un ancien).
    priceId === WELCOME_PRICE_IDS.lifetime ||
    priceId === WELCOME_PRICE_IDS_B.lifetime ||
    priceId === PREVIOUS_DEC9_WELCOME_PRICE_IDS.lifetime ||
    priceId === PREVIOUS_DEC_WELCOME_PRICE_IDS.lifetime ||
    priceId === process.env.STRIPE_PRICE_ID_LIFETIME?.trim() ||
    priceId === REGULAR_PRICE_IDS.lifetime ||
    priceId === PREVIOUS_60_PRICE_IDS.lifetime ||
    priceId === PREVIOUS_70_PRICE_IDS.welcomeLifetime ||
    priceId === PREVIOUS_70_PRICE_IDS.lifetime ||
    priceId === PREVIOUS_30_PRICE_IDS.welcomeLifetime ||
    priceId === PREVIOUS_30_PRICE_IDS.lifetime ||
    priceId === LIFETIME_PROMO.priceId ||
    priceId === NOEL3_LIFETIME_PRICE_ID ||
    priceId === NOEL3_LIFETIME_PRICE_ID_56
  )
    return "lifetime";
  return null;
}

/**
 * Appelée uniquement après un credit LTV réussi (voir le webhook
 * "invoice.paid") -- hérite donc gratuitement de la même protection contre
 * la course invoice.paid / checkout.session.completed (stripe_customer_id
 * pas encore posé sur le profil) : si creditInvoicePayment n'a pas matché
 * de profil, cette fonction n'est jamais appelée, et Stripe retentera le
 * même webhook plus tard.
 */
// Règle de Nathan : l'affilié touche sa commission sur la vente, une seule
// fois -- jamais sur les renouvellements mensuels ni sur un changement de
// formule. invoice.paid se déclenche pourtant à CHAQUE facture (premier
// paiement, puis chaque mois) : sans ce filtre, 50 % de chaque
// renouvellement partait en commission.
const NON_COMMISSIONABLE_BILLING_REASONS = new Set(["subscription_cycle", "subscription_update", "subscription_threshold"]);

export async function creditAffiliateCommission(
  invoice: Stripe.Invoice,
  customerId: string,
): Promise<{ error?: string }> {
  if (invoice.billing_reason && NON_COMMISSIONABLE_BILLING_REASONS.has(invoice.billing_reason)) {
    console.log("creditAffiliateCommission: renouvellement, pas de commission", {
      invoiceId: invoice.id,
      customerId,
      billingReason: invoice.billing_reason,
    });
    return {};
  }

  const priceRef = invoice.lines.data[0]?.pricing?.price_details?.price;
  const priceId = typeof priceRef === "string" ? priceRef : (priceRef?.id ?? null);
  const planInterval = planLabelForPriceId(priceId);
  if (!planInterval) {
    // Jamais une erreur en soi (formule quotidienne, ou paiement hors
    // abonnement) -- mais sans ce log, impossible de distinguer après coup
    // "normal, pas éligible" de "STRIPE_PRICE_ID_WEEKLY/STRIPE_PRICE_ID ne
    // matche plus le vrai price Stripe" (ex: env var pas encore repropagée
    // juste après un changement de prix). Voir l'audit du 15/09.
    console.log("creditAffiliateCommission: plan non commissionnable, ignoré", {
      invoiceId: invoice.id,
      customerId,
      priceId,
    });
    return {};
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, affiliate_id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  if (profileError) return { error: profileError.message };
  if (!profile?.affiliate_id) {
    // Idem : jamais une erreur (la personne n'est simplement pas venue via
    // un lien d'affiliation), mais sans log, un vrai bug d'attribution à
    // l'inscription (cookie aff_code perdu, code mal transmis...) serait
    // indiscernable d'un client venu par un autre canal.
    console.log("creditAffiliateCommission: profil sans affiliate_id, ignoré", {
      invoiceId: invoice.id,
      customerId,
      profileId: profile?.id ?? null,
    });
    return {};
  }

  const commissionCents = Math.round(invoice.amount_paid * COMMISSION_RATE);

  const { error } = await admin.from("affiliate_commissions").insert({
    affiliate_id: profile.affiliate_id,
    referred_user_id: profile.id,
    invoice_id: invoice.id,
    amount_paid_cents: invoice.amount_paid,
    commission_cents: commissionCents,
    plan_interval: planInterval,
  });
  // 23505 = violation de contrainte unique sur invoice_id : ce paiement a
  // déjà été commissionné (webhook rejoué) -- jamais une vraie erreur.
  if (error && error.code !== "23505") return { error: error.message };
  if (!error) {
    console.log("creditAffiliateCommission: commission créditée", {
      invoiceId: invoice.id,
      affiliateId: profile.affiliate_id,
      planInterval,
      commissionCents,
    });
  }
  return {};
}
