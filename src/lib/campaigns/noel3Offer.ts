import type { GoPlanOffer } from "@/lib/premium/goOffer";
import { PLAN_PRICES, WELCOME_PRICE_IDS } from "@/lib/pricing/plans";

// Offre de Noël (Nathan, 24/12) : 1 mois 3 € puis 9,99 €, 3 mois 6 € puis 20 €,
// à vie 32 € (56 € jusqu'au 24/12 au soir, moins cher ensuite sur décision de Nathan). Mêmes prix pour tous les destinataires de l'email, quel que soit
// leur groupe du test de prix : l'email, /paiement et Stripe affichent la même
// chose. Sans dépendance serveur : lu par la page, le paiement et les tests.
export type Noel3Plan = "monthly" | "quarterly" | "lifetime";
export const NOEL3_PLANS: readonly Noel3Plan[] = ["monthly", "quarterly", "lifetime"];

/** 31/12 à minuit (Paris). */
export const NOEL3_ENDS_AT = Date.parse("2026-12-31T23:00:00Z");
// Coupon Stripe : 70 % sur le premier paiement seulement, produit de l'abonnement.
export const NOEL3_COUPON_ID = "NOEL70_2026";
export const NOEL3_PERCENT = 70;
export const NOEL3_LIFETIME_PRICE_ID = "price_1UqK7ARd6r34OMU603vdNYh9";
// 56 € : ne se vend plus, reste reconnu pour un paiement déjà ouvert.
export const NOEL3_LIFETIME_PRICE_ID_56 = "price_1Uq3krRd6r34OMU6niB0Bb7T";

export const NOEL3_OFFERS: Record<Noel3Plan, { priceId: string; coupon: boolean; full: string; first: string }> = {
  monthly: { priceId: WELCOME_PRICE_IDS.monthly, coupon: true, full: PLAN_PRICES.monthly.welcome, first: "3 €" },
  quarterly: { priceId: WELCOME_PRICE_IDS.quarterly, coupon: true, full: PLAN_PRICES.quarterly.welcome, first: "6 €" },
  lifetime: { priceId: NOEL3_LIFETIME_PRICE_ID, coupon: false, full: "32 €", first: "32 €" },
};

export function isNoel3Plan(plan: unknown): plan is Noel3Plan {
  return plan === "monthly" || plan === "quarterly" || plan === "lifetime";
}

/** Carte de /paiement au prix de Noël (la remise de 70 % est affichée par la page). */
export function noel3GoOffer(base: GoPlanOffer, plan: Noel3Plan): GoPlanOffer {
  return { ...base, price: NOEL3_OFFERS[plan].full, regular: null, badge: "Prix de Noël", endsAt: null, minutesLeft: null };
}
