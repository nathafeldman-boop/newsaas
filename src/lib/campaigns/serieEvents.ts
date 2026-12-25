// Série d'emails Premium (Nathan, 24/10) : 5 emails au plus, un tous les 2-3
// jours, chacun noté avec son numéro (metadata.step). Fichier à part, sans
// dépendance : lu aussi par le calcul du prix de bienvenue.
export const SALES_SERIES_EVENT = "email_serie_premium_2026_10";

// Relance quotidienne des paiements Stripe non finalisés (25/10), une
// seule par paiement abandonné depuis le 21/12 (voir relanceCheckoutDaily.ts).
export const CHECKOUT_DAILY_EVENT = "email_relance_checkout_quotidienne";

// Email « tu as regardé Premium » du 7/11 (lib/campaigns/prixVus.ts), une
// fois par compte : le prix de bienvenue repart de zéro au clic.
export const PRICES_SEEN_EVENT = "email_prix_vus_2026_11";

// Email « -20 % pendant 48 h » du 12/12 (lib/campaigns/promo20.ts) : le clic
// ouvre le prix de bienvenue (10 minutes) et le code STAGE20 (48 h).
export const PROMO20_EVENT = "email_promo20_2026_12";

// Email « -50 % pendant 24 h » du 21/12 (lib/campaigns/promo50.ts) : le prix
// de bienvenue ET le code RETOUR50 tiennent 24 h à partir de l'envoi, le prix
// écrit dans l'email reste donc vrai jusqu'à la date annoncée.
export const PROMO50_EVENT = "email_promo50_2026_12";
export const PROMO50_HOURS = 24;

// Email « ton paiement n'est pas passé » du 22/12 (lib/campaigns/paiementRefuse.ts) :
// renouvellement refusé. Le prix de bienvenue tient 48 h à partir de l'envoi.
export const PAYMENT_REFUSED_EVENT = "email_paiement_refuse";
export const PAYMENT_REFUSED_HOURS = 48;

// Lien envoyé à un parent (ou à qui paie) depuis la page des prix (25/12) : le
// prix de bienvenue tient 48 h, le temps que la personne ouvre le lien. Noté
// une seule fois par compte (premium/actions.ts), donc jamais relancé.
export const PARENT_LINK_EVENT = "parent_pay_link";
export const PARENT_LINK_HOURS = 48;

// Email de Noël « 3 € » du 24/12 (lib/campaigns/noel3.ts) : prix de Noël
// jusqu'au 31/12 à minuit (Paris) pour les comptes qui l'ont reçu.
export const NOEL3_EVENT = "email_noel3_2026_12";
