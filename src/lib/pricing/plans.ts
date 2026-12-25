// Tarifs Stageio (20/10, décision de Nathan) : prix réguliers 12,79 €/mois et
// 63,99 € à vie (+60 %). Prix de bienvenue (les anciens prix, 7,99 € et
// 39,99 €) pendant 10 minutes (20 jusqu'au 22/10) à compter de la première fois où la personne
// voit la page Premium -- un vrai délai, compté côté serveur, qui ne repart
// jamais à zéro. Ni « −X % » ni prix barré : en France une réduction se
// calcule depuis le prix le plus bas des 30 derniers jours (7,99 €), donc
// on affiche le prix de bienvenue, le temps restant et le prix d'après.
// Fichier sans import serveur : lu aussi par le paywall (composant client).

export const WELCOME_WINDOW_MS = 10 * 60 * 1000;

/** Fin de l'offre de Noël : 25 décembre 2026 à minuit, heure de Paris. */
export const CHRISTMAS_OFFER_ENDS = Date.parse("2026-12-25T23:00:00Z");
/** Début du 25 décembre 2026, heure de Paris. */
export const CHRISTMAS_DAY_START = Date.parse("2026-12-24T23:00:00Z");

/** Le jour de Noël, le prix de bienvenue tient pour tout le monde jusqu'à minuit (sinon null). */
export function christmasDayEndsAt(now: number = Date.now()): number | null {
  return now >= CHRISTMAS_DAY_START && now < CHRISTMAS_OFFER_ENDS ? CHRISTMAS_OFFER_ENDS : null;
}

// Promo sur l'accès à vie (Nathan, nuit du 22 au 23/10) : pendant 48 h,
// jusqu'au dimanche 25/10 à 0 h 30 (Paris), le prix de bienvenue de l'accès
// à vie passe de 39,99 € à 30 €, toujours avec le chrono de 10 min (ensuite
// 63,99 €). Affichée « Promo » avec 39,99 € barré, sans parler des 48 h
// (choix de Nathan). Prix barré légal : 39,99 € est bien le prix le plus bas
// de l'accès à vie sur les 30 jours d'avant (vérifié dans Stripe le 23/10).
export const LIFETIME_PROMO = {
  price: "30 €",
  referencePrice: "39,99 €",
  endsAt: Date.parse("2026-10-24T22:30:00Z"),
  priceId: process.env.STRIPE_PRICE_ID_LIFETIME_PROMO?.trim() || "price_1UTUL8Rd6r34OMU6yx7sViTI",
};

// Lu hors du rendu (page serveur, action de paiement) : l'heure courante.
export function isLifetimePromoActive(now: number = Date.now()): boolean {
  return now < LIFETIME_PROMO.endsAt;
}

// Offre 48 h par email (Nathan, 28/10 : « l'offre de bienvenue plus […] 30
// euros accès à vie […] pendant 48 heures juste pour vous », comme l'email
// du 24/10 qui avait ramené des paiements). Le premier email de la série
// Premium reçu pendant la campagne ouvre, pour ce compte seulement, 48 h de
// prix de bienvenue (7,99 €/mois, 9,99 € pour une offre ouverte depuis le
// test de prix du 29/10) avec l'accès à vie au prix de 30 € (le
// même prix Stripe que la promo du 23-25/10). Délai compté côté serveur
// depuis l'envoi, jamais rouvert. Ni prix barré ni « baisse de prix » : 30 €
// est déjà le prix le plus bas de l'accès à vie sur les 30 derniers jours.
// Salve du 5/11 (Nathan : « une autre salve de 400 emails avec l'accès à vie
// à 30 € et l'Auto à 63,23 € […] dès qu'ils reçoivent l'email, ils ont 20
// minutes pour faire leur choix ») : l'email ouvre une offre rien qu'au
// destinataire (EMAIL_OFFER), mêmes prix que l'offre 48 h, avec en plus
// l'Auto à vie à 63,23 € (prix Stripe créé le 5/11, clé de recherche
// stageio_auto_lifetime_6323). Les offres 48 h ouvertes avant (série
// Premium, 28/10-1/11) étaient toutes finies le 3/11 : toute offre en cours
// a donc ce prix. Ni prix barré ni « réduction » (30 € était déjà le prix le
// plus bas des 30 derniers jours) : seulement le prix et celui d'après.
export const FLASH_OFFER = {
  windowMs: 48 * 60 * 60 * 1000,
  lifetimePrice: LIFETIME_PROMO.price,
  autoLifetimePrice: "63,23 €",
  autoLifetimeCents: 6323,
  autoLifetimePriceId: "price_1UYTcNRd6r34OMU6ChiGzjtC",
  // Emails envoyés dans cette période : ils ouvrent l'offre (dimanche 1/11 à 21 h à Paris).
  start: Date.parse("2026-10-28T17:00:00Z"),
  end: Date.parse("2026-11-01T20:00:00Z"),
};

// Offre de l'email du 5/11 : le lien marche 48 h après l'envoi ; dès la
// première visite de la page Premium (ou du lien de paiement) après l'email,
// le prix est bloqué 20 minutes, une seule fois, compté côté serveur.
export const EMAIL_OFFER = {
  windowMs: 20 * 60_000,
  linkMs: 48 * 60 * 60 * 1000,
};

// Fin de l'offre de l'email d'un compte. emailAt : envoi de l'email (null :
// pas reçu) ; firstViewAt : première visite après l'email (null : pas encore
// venu, le délai commence maintenant si le lien marche encore).
export function emailOfferEnd(emailAt: string | null, firstViewAt: string | null, now: number): number | null {
  if (!emailAt) return null;
  if (firstViewAt) return Date.parse(firstViewAt) + EMAIL_OFFER.windowMs;
  return now < Date.parse(emailAt) + EMAIL_OFFER.linkMs ? now + EMAIL_OFFER.windowMs : null;
}

export function isFlashCampaignOpen(now: number = Date.now()): boolean {
  return now >= FLASH_OFFER.start && now < FLASH_OFFER.end;
}

// Prix spécial de l'accès à vie montré au paywall, pendant le prix de
// bienvenue : l'offre 48 h du compte, ou la promo du 23-25/10.
// autoPrice : prix de l'Auto à vie pendant l'offre (offre 48 h seulement).
export type LifetimeOffer = { kind: "flash" | "promo"; price: string; endsAt: number; strike: string | null; badge: string; autoPrice: string | null };

export function lifetimeOfferFor(flashEndsAt: number | null, now: number = Date.now()): LifetimeOffer | null {
  if (flashEndsAt !== null && now < flashEndsAt) {
    return { kind: "flash", price: FLASH_OFFER.lifetimePrice, endsAt: flashEndsAt, strike: null, badge: "Offre de l'email", autoPrice: FLASH_OFFER.autoLifetimePrice };
  }
  if (isLifetimePromoActive(now)) {
    return { kind: "promo", price: LIFETIME_PROMO.price, endsAt: LIFETIME_PROMO.endsAt, strike: LIFETIME_PROMO.referencePrice, badge: "Promo", autoPrice: null };
  }
  return null;
}

// Test de prix n°1 (Nathan, nuit du 28 au 29/10 : « le prix de base à
// 7,99 €, tu l'augmentes à 10 € [...] ou 9,99 € [...] c'est le prix de
// bienvenue, après tu l'augmentes à plus de 60 % [...] pareil pour celui à
// 17,99 € [...] et son accès à vie à 80 € » ; 2 jours, puis il garde ou
// revient aux anciens prix). Mensuel Premium : 9,99 € de bienvenue, 15,99 €
// ensuite (+60 %). Stageio Auto : 17,99 €/mois et 80 € à vie deviennent les
// prix de bienvenue (mêmes 10 minutes), ensuite 28,79 €/mois et 128 € à vie
// (+60 %). L'accès à vie Premium ne change pas. Les abonnements déjà en
// cours gardent leur prix (Stripe ne touche jamais à un abonnement existant).
// Offres déjà ouvertes avant le début (offre 48 h par email, chrono de
// 10 minutes) : tenues à 7,99 €/mois jusqu'à leur fin (voir isLegacyOffer).
// Suivi : onglet Tests de l'admin (lib/pricing/tests.ts).
export const PRICE_TEST_START = Date.parse("2026-10-29T00:10:00Z");

// Accès à vie de bienvenue : 40 € (31/10, Nathan : « remets celui à 40 €/vie »),
// le prix que Stripe encaisse réellement (4 000 centimes, voir
// WELCOME_PRICE_IDS.lifetime). Le site affichait 39,99 € alors que Stripe
// encaissait 40,00 € : l'affichage suit maintenant le prix encaissé. Un essai
// à 50 € a été en ligne quelques heures le 31/10, puis retiré.
// 21/11 (Nathan : « augmente de 70 % au lieu de 60 ») : après les 10 minutes,
// 16,99 €/mois et 68 € à vie (prix Stripe créés le 21/11, clés
// stageio_premium_monthly_1699 / stageio_premium_lifetime_6800). Les prix
// d'avant (15,99 € et 63,99 €) restent reconnus (abonnements en cours).
// 25/11 (Nathan : « augmente les prix de base de plus 30 % sur toutes les
// offres mais garde les mêmes règles ») : prix de bienvenue +30 % (12,99 €/mois
// et 52 € à vie), toujours 10 minutes, puis toujours +70 % (22,09 €/mois et
// 88,40 € à vie). Prix Stripe créés le 25/11 (clés stageio_premium_monthly_1299
// / _2209, stageio_premium_lifetime_5200 / _8840). Les prix d'avant (9,99 € /
// 40 € de bienvenue, 16,99 € / 68 € ensuite) restent reconnus.
// 26/11 (Nathan : « supprime l'abonnement auto […] à la place tu vas me créer
// un trimestriel […] à 22 € […] le à vie à 50 € […] fais pas +70 %, fais +60 %
// au bout de 10 minutes ») : trimestriel 22 € les 3 mois (moins cher que deux
// mois), à vie 50 €, toujours 10 minutes, puis +60 % (20,79 €/mois, 35,20 € les
// 3 mois, 80 € à vie). Prix Stripe du 26/11 (clés stageio_premium_monthly_2079,
// stageio_premium_quarterly_2200 / _3520, stageio_premium_lifetime_8000 ; le
// 50 € à vie stageio_premium_lifetime_5000 existait depuis l'essai du 31/10).
// 9/12 (Nathan : « le prix du mois à 10,99 […] 19,99 […] pour le trimestriel
// […] 39,99 euros pour celui à vie ») : nouveaux prix de bienvenue (clés
// stageio_premium_monthly_1099, _quarterly_1999, _lifetime_3999), mêmes
// 10 minutes, mêmes prix ensuite. Les prix d'avant (12,99 €, 25 €, 50 €)
// restent reconnus (PREVIOUS_DEC_WELCOME_PRICE_IDS).
// 12/12 (Nathan : « tu gardes le prix à 9,99 € et à 50 % des autres tu mets
// 15 € […] pour l'une 10, 20 et 40, pour l'autre 15, 28 et 70 ») : test A/B
// des prix de bienvenue (mêmes 10 minutes, mêmes prix ensuite). Groupe tiré
// du premier octet de l'identifiant du compte (indépendant du test de page
// de paiement, qui lit le dernier). PLAN_PRICES = groupe A (pages sans compte).
export type PriceGroup = "a" | "b";
export const PRICE_AB_START = Date.parse("2026-12-11T18:30:00Z"); // mise en ligne (« lance », 11/12 vers 19 h 30)
export function priceGroup(userId: string | null | undefined): PriceGroup {
  if (!userId) return "a";
  const byte = parseInt(userId.replace(/-/g, "").slice(0, 2), 16);
  return Number.isNaN(byte) || byte % 2 === 0 ? "a" : "b";
}

/** Fin du test (25/12) : les prix du groupe A pour tout le monde. priceGroup ne sert plus qu'aux statistiques. */
export const PRICE_AB_END = Date.parse("2026-12-25T05:00:00Z");
export function salePriceGroup(userId: string | null | undefined, now: number = Date.now()): PriceGroup {
  return now >= PRICE_AB_END ? "a" : priceGroup(userId);
}

export const PLAN_PRICES = {
  monthly: { welcome: "9,99 €", regular: "20,79 €" },
  quarterly: { welcome: "20 €", regular: "35,20 €" },
  lifetime: { welcome: "40 €", regular: "80 €" },
} as const;

export const PLAN_PRICES_B = {
  monthly: { welcome: "15 €", regular: "20,79 €" },
  quarterly: { welcome: "28 €", regular: "35,20 €" },
  lifetime: { welcome: "70 €", regular: "80 €" },
} as const;

export function planPricesFor(group: PriceGroup) {
  return group === "b" ? PLAN_PRICES_B : PLAN_PRICES;
}

/** « 40 € à vie ou 9,99 €/mois » : rappel du prix dans les écrans réservés à Premium. */
export const PREMIUM_PRICE_LINE = `${PLAN_PRICES.lifetime.welcome} à vie ou ${PLAN_PRICES.monthly.welcome}/mois`;

// Prix de bienvenue mensuel d'avant le test (7,99 €, STRIPE_PRICE_ID) : pour
// les offres ouvertes avant le début du test.
export const PREVIOUS_MONTHLY_WELCOME = {
  price: "7,99 €",
  priceId: process.env.STRIPE_PRICE_ID?.trim() || "price_1UBI7gRd6r34OMU6p4OwQ4tB",
};

// Prix Stripe (identifiants écrits ici, jamais lus d'une variable : une
// ancienne variable Vercel ne peut pas les remplacer). Créés le 29/10 sur
// les produits Stageio Premium et Stageio Auto (clés de recherche
// stageio_premium_monthly_999 / _1599, stageio_auto_monthly_2879,
// stageio_auto_lifetime_12800). L'accès à vie Premium de bienvenue, 40 €
// (produit « stageio ultime », price_1UKKbZ…, vérifié dans Stripe le 31/10 :
// c'est le prix des paiements à vie de bienvenue d'avant la promo), est écrit
// ici lui aussi : la variable STRIPE_PRICE_ID_LIFETIME ne sert plus qu'à
// reconnaître les achats (voir creditAffiliateCommission).
// Prix de bienvenue du test A/B du 12/12 : groupe A (9,99 € : prix du
// 29/10, toujours actif ; 20 € et 40 € créés le 12/12) et groupe B (15 €,
// 28 €, 70 €, créés le 12/12). Clés stageio_premium_monthly_999 / _1500,
// _quarterly_2000 / _2800, _lifetime_4000 / _7000.
export const WELCOME_PRICE_IDS = {
  monthly: "price_1UVgQ8Rd6r34OMU6ryHQt9VZ",
  quarterly: "price_1UlYNjRd6r34OMU6vwi7oD2P",
  lifetime: "price_1UlYPpRd6r34OMU6k2dDqFBi",
};
export const WELCOME_PRICE_IDS_B = {
  monthly: "price_1UlYMZRd6r34OMU6Sq3sgHJy",
  quarterly: "price_1UlYNnRd6r34OMU6fsE02rsg",
  lifetime: "price_1UlYPuRd6r34OMU6PX86cpLM",
};
export function welcomePriceIdsFor(group: PriceGroup) {
  return group === "b" ? WELCOME_PRICE_IDS_B : WELCOME_PRICE_IDS;
}

/** Prix de bienvenue du 9 au 12/12 (10,99 €/mois, 19,99 € les 3 mois, 39,99 € à vie), toujours reconnus. */
export const PREVIOUS_DEC9_WELCOME_PRICE_IDS = {
  monthly: "price_1UkmsxRd6r34OMU6Jsnhb3TE",
  quarterly: "price_1Ukmt2Rd6r34OMU6ctWJiEw7",
  lifetime: "price_1Ukmt7Rd6r34OMU6Gff3cR5b",
};

/** Prix de bienvenue du 25/11 au 9/12 (12,99 €/mois, 25 € les 3 mois, 50 € à vie), toujours reconnus. */
export const PREVIOUS_DEC_WELCOME_PRICE_IDS = {
  monthly: "price_1UfhSMRd6r34OMU6NryIV3Cf",
  quarterly: "price_1UiiMkRd6r34OMU6Kbmo4iTf",
  lifetime: "price_1UWeVYRd6r34OMU6dpfEj5Nz",
};

export const REGULAR_PRICE_IDS = {
  monthly: "price_1Ug40SRd6r34OMU6h60rl1er",
  quarterly: "price_1Ug40pRd6r34OMU68WJJu8WU",
  lifetime: "price_1Ug40wRd6r34OMU6Ok4rueUz",
};

/** Prix du 25 au 26/11 (52 € à vie de bienvenue, 22,09 €/mois et 88,40 € à vie ensuite), toujours reconnus. */
export const PREVIOUS_30_PRICE_IDS = {
  welcomeLifetime: "price_1UfhqcRd6r34OMU6OvEgKJe9",
  monthly: "price_1UfhqRRd6r34OMU64icyCHdX",
  lifetime: "price_1UfhqpRd6r34OMU6I1RtI5m7",
};

/** Prix d'avant le 25/11 (9,99 €/mois et 40 € à vie de bienvenue, 16,99 € et 68 € ensuite), toujours reconnus. */
export const PREVIOUS_70_PRICE_IDS = {
  welcomeMonthly: "price_1UVgQ8Rd6r34OMU6ryHQt9VZ",
  welcomeLifetime: "price_1UKKbZRd6r34OMU6kRyLZJPZ",
  monthly: "price_1Ue2dZRd6r34OMU67ZT32VvM",
  lifetime: "price_1Ue2dgRd6r34OMU6wG3qb0bQ",
};

/** Prix d'après le chrono avant le 21/11 (+60 %) : 15,99 €/mois et 63,99 € à vie, toujours reconnus. */
export const PREVIOUS_60_PRICE_IDS = {
  monthly: "price_1UTNd7Rd6r34OMU6HWEXPWsr",
  lifetime: process.env.STRIPE_PRICE_ID_LIFETIME_REGULAR?.trim() || "price_1USaRjRd6r34OMU6JhNZAkDw",
};

// Prix d'avant le test, toujours reconnus (abonnements déjà en cours,
// commissions des affiliés, statistiques) : 12,79 €/mois (20/10).
export const PREVIOUS_REGULAR_MONTHLY_PRICE_ID = process.env.STRIPE_PRICE_ID_REGULAR?.trim() || "price_1USaRfRd6r34OMU6D3mrspqO";

/** Tous les prix du mensuel Premium, anciens compris. */
export function premiumMonthlyPriceIds(): string[] {
  return [
    PREVIOUS_MONTHLY_WELCOME.priceId,
    PREVIOUS_70_PRICE_IDS.welcomeMonthly,
    WELCOME_PRICE_IDS.monthly,
    WELCOME_PRICE_IDS_B.monthly,
    PREVIOUS_DEC9_WELCOME_PRICE_IDS.monthly,
    PREVIOUS_DEC_WELCOME_PRICE_IDS.monthly,
    PREVIOUS_REGULAR_MONTHLY_PRICE_ID,
    PREVIOUS_60_PRICE_IDS.monthly,
    PREVIOUS_70_PRICE_IDS.monthly,
    PREVIOUS_30_PRICE_IDS.monthly,
    REGULAR_PRICE_IDS.monthly,
  ];
}

/** Prix du trimestriel Premium (26/11). */
export function premiumQuarterlyPriceIds(): string[] {
  // price_1Ug40k… : 22 € de bienvenue du 26/11 au 3/12, toujours reconnu.
  return [WELCOME_PRICE_IDS.quarterly, WELCOME_PRICE_IDS_B.quarterly, PREVIOUS_DEC9_WELCOME_PRICE_IDS.quarterly, PREVIOUS_DEC_WELCOME_PRICE_IDS.quarterly, "price_1Ug40kRd6r34OMU6hHufgQji", REGULAR_PRICE_IDS.quarterly];
}

// Offre ouverte avant le début du test (offre 48 h reçue par email, ou
// chrono de 10 minutes lancé juste avant) : son prix mensuel de bienvenue
// reste celui annoncé, 7,99 €. windowStart : début de l'offre en cours.
export function isLegacyOffer(windowStart: number | null): boolean {
  return windowStart !== null && windowStart < PRICE_TEST_START;
}

// Début de l'offre en cours au moment `now` (offre 48 h d'abord, sinon
// chrono de 10 minutes), ou null s'il n'y en a plus. marginMs : la minute de
// marge du paiement (un clic à la dernière seconde garde le prix affiché).
export function offerWindowStart(welcomeEndsAt: number, flashEndsAt: number | null, now: number, marginMs = 0): number | null {
  if (flashEndsAt !== null && now <= flashEndsAt + marginMs) return flashEndsAt - FLASH_OFFER.windowMs;
  if (now <= welcomeEndsAt + marginMs) return welcomeEndsAt - WELCOME_WINDOW_MS;
  return null;
}

export type PriceTier = "welcome" | "regular";

// « 9,99 € » -> 9.99
export function euroAmount(price: string): number {
  return Number(price.replace(/[^0-9,]/g, "").replace(",", "."));
}

/** Hausse après le prix de bienvenue, arrondie vers le bas (« au moins +70 % » reste vrai). */
export function priceIncreasePct(from: string, to: string): number {
  return Math.floor((euroAmount(to) / euroAmount(from) - 1) * 100 + 1e-9);
}

/** Prix affichés au paywall (un seul objet, lu côté serveur puis passé aux composants). */
export type PriceSheet = {
  monthly: { welcome: string; regular: string };
  quarterly: { welcome: string; regular: string };
  lifetime: { welcome: string; regular: string };
  auto: { monthly: { welcome: string; regular: string }; lifetime: { welcome: string; regular: string } };
};

export function priceSheet(legacy = false, group: PriceGroup = "a"): PriceSheet {
  const p = planPricesFor(group);
  return {
    monthly: { welcome: legacy ? PREVIOUS_MONTHLY_WELCOME.price : p.monthly.welcome, regular: p.monthly.regular },
    quarterly: { ...p.quarterly },
    lifetime: { ...p.lifetime },
    auto: { monthly: { ...AUTO_PRICES.monthly }, lifetime: { ...AUTO_PRICES.lifetime } },
  };
}

// Formule « Stageio Auto » (24/10, demande de Nathan) : Premium + chaque
// like envoie la candidature tout seul (jusqu'à 100 par jour, au-delà le
// like redevient un favori) + boîte mail de candidature. 17,99 €/mois ou
// 80 € à vie. Prix créés le 24/10 sur le produit Stripe « Stageio Auto »
// (clés de recherche stageio_auto_monthly_1799 / stageio_auto_lifetime_8000).
// Test de prix du 29/10 : ces prix deviennent les prix de bienvenue de
// l'Auto ; ensuite 28,79 €/mois et 128 € à vie (voir PRICE_TEST_START).
// 21/11 : après le chrono, +70 % : 30,59 €/mois et 136 € à vie (avant : 28,79 € et 128 €).
// 25/11 : +30 % sur le prix de bienvenue (23,39 €/mois, 104 € à vie), puis
// toujours +70 % (39,77 €/mois, 176,80 € à vie) ; prix Stripe du 25/11 (clés
// stageio_auto_monthly_2339 / _3977, stageio_auto_lifetime_10400 / _17680).
export const AUTO_PRICES = {
  monthly: { welcome: "23,39 €", regular: "39,77 €" },
  lifetime: { welcome: "104 €", regular: "176,80 €" },
} as const;
export const AUTO_MONTHLY_CENTS = 2339;
/** Montants mensuels de l'Auto (bienvenue et normal, anciens compris) : repli de isAutoTier. */
export const AUTO_MONTHLY_CENTS_ALL = [1799, 2879, 3059, 2339, 3977];
export const AUTO_DAILY_LIMIT = 100;
// Écrits ici, jamais lus d'une variable Vercel (une ancienne valeur
// remettrait les anciens prix).
export const AUTO_PRICE_IDS = {
  monthly: "price_1Ufhr2Rd6r34OMU6rVGQ4Qrs",
  lifetime: "price_1UfhsHRd6r34OMU6MUOtH6Ys",
};
export const AUTO_REGULAR_PRICE_IDS = {
  monthly: "price_1UfhrfRd6r34OMU6t0jUHjyL",
  lifetime: "price_1UfhsXRd6r34OMU6yjovrKqa",
};
/** Prix Auto d'avant le 25/11 (17,99 € / 80 € de bienvenue, 30,59 € / 136 € ensuite), toujours reconnus. */
export const AUTO_PREVIOUS_70_PRICE_IDS = {
  welcomeMonthly: process.env.STRIPE_PRICE_ID_AUTO_MONTHLY?.trim() || "price_1UU96mRd6r34OMU6vrO0Mhln",
  welcomeLifetime: process.env.STRIPE_PRICE_ID_AUTO_LIFETIME?.trim() || "price_1UU96qRd6r34OMU6aTrAx6Ho",
  monthly: "price_1Ue2dkRd6r34OMU6MaC0vLWD",
  lifetime: "price_1Ue2dpRd6r34OMU6RX9mGruQ",
};
/** Prix Auto d'après le chrono avant le 21/11 (28,79 €/mois, 128 € à vie). */
export const AUTO_PREVIOUS_60_PRICE_IDS = {
  monthly: "price_1UVgQQRd6r34OMU6AQ5zKrNg",
  lifetime: "price_1UVgQSRd6r34OMU6uBNB4JD5",
};
/** Tous les prix du mensuel Auto : un abonnement à l'un d'eux est l'Auto. */
export const AUTO_MONTHLY_PRICE_IDS = [
  AUTO_PRICE_IDS.monthly,
  AUTO_PREVIOUS_70_PRICE_IDS.welcomeMonthly,
  AUTO_PREVIOUS_60_PRICE_IDS.monthly,
  AUTO_PREVIOUS_70_PRICE_IDS.monthly,
  AUTO_REGULAR_PRICE_IDS.monthly,
];
