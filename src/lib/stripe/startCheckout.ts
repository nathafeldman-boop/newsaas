import { trustVariant } from "@/lib/ab/trust";
import { after } from "next/server";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { FUNNEL_PLANS, isFunnelPlanKey } from "@/lib/funnels/plans";
import { funnelGroup } from "@/lib/ab/funnel";
import Stripe from "stripe";
import { recordCheckoutOpened } from "@/lib/stripe/checkoutReminder";
import { EXIT_OFFER, exitOfferVariant } from "@/lib/ab/exitOffer";
import { PROMO20, promo20DeadlineFor } from "@/lib/campaigns/promo20";
import { PROMO50, promo50DeadlineFor } from "@/lib/campaigns/promo50";
import { noel3DeadlineFor } from "@/lib/campaigns/noel3";
import { isNoel3Plan, NOEL3_COUPON_ID, NOEL3_OFFERS } from "@/lib/campaigns/noel3Offer";
import {
  AUTO_PRICE_IDS,
  FLASH_OFFER,
  AUTO_REGULAR_PRICE_IDS,
  isLegacyOffer,
  LIFETIME_PROMO,
  offerWindowStart,
  PREVIOUS_MONTHLY_WELCOME,
  REGULAR_PRICE_IDS,
  salePriceGroup,
  welcomePriceIdsFor,
} from "@/lib/pricing/plans";
import { isPremium } from "@/lib/subscription/isPremium";
import { LIFETIME_SWITCH_KIND, switchableSubscription } from "@/lib/stripe/lifetimeSwitch";
import { syncSubscriptionToProfile } from "@/lib/stripe/syncSubscription";
import { isAutoTier } from "@/lib/subscription/isPremium";
import { isAutoOfferAvailable } from "@/lib/subscription/autoAvailability";
import type { Profile } from "@/types/database";
import { getFlashEndsAt, getWelcomeEndsAt } from "@/lib/pricing/welcome";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe/client";
import { SITE_URL } from "@/lib/site";

export async function getOrCreateStripeCustomer(userId: string, email: string | null, supabase: DbClient) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", userId)
    .single();

  if (profile?.stripe_customer_id) return profile.stripe_customer_id;

  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    email: email ?? undefined,
    metadata: { supabase_user_id: userId },
  });

  // Client admin : les colonnes de paiement ne sont écrites que par le
  // serveur (trigger protect_paid_profile_columns, SQL du 24/10).
  await createAdminClient()
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", userId);

  return customer.id;
}

// Moyens de paiement du Checkout (configuration Stripe, sans Link) : carte,
// Apple Pay, Google Pay, PayPal, Revolut Pay, Klarna.
export const STRIPE_PAYMENT_METHOD_CONFIGURATION = "pmc_1USF5tRd6r34OMU6D2srsCEl";

export type CheckoutError = "already_subscribed" | "not_configured" | "checkout_failed" | "upgrade_failed" | "login_required" | "auto_closed";

type DbClient = Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createAdminClient>;

// Paiement depuis un lien d'email signé, sans session (lib/premium/goLink.ts,
// 6/11) : le profil est lu avec le client admin (sans session, la lecture
// normale ne voit rien : ni abonnement en cours, ni client Stripe), le retour
// de Stripe se fait sur des pages publiques (/paiement-recu, ou cancelUrl si
// la personne revient sans payer), et rien n'est jamais prélevé sans passer
// par la page de paiement Stripe.
// embedded (10/12, test A/B, voir lib/ab/checkout.ts) : paiement dans une
// fenêtre de l'appli (Stripe Embedded Checkout) au lieu de la page Stripe.
export type CheckoutOptions = { guest?: { cancelUrl: string }; embedded?: boolean };

const GUEST_SUCCESS_URL = `${SITE_URL}/paiement-recu?session_id={CHECKOUT_SESSION_ID}`;

// Page de paiement Stripe aux couleurs de Stageio (28/10, Nathan : « les
// gens arrivent sur la page de paiement mais ne paient pas » ; 1 paiement
// sur 6 personnes ce jour-là, et aucune n'avait même essayé une carte). Le
// compte Stripe est partagé : son nom (« SMARTAPP ») et son bouton bleu
// s'affichaient en haut de la page. Réglages posés session par session
// (branding_settings), jamais sur le compte. Sous le bouton payer, ce qui
// rassure : paiement sécurisé, accès immédiat, sans engagement (mensuel) ou
// paiement unique (à vie), et la garantie quand l'étudiant l'a vue.
async function checkoutPresentation(lifetime: boolean, embedded: boolean, trust: boolean, switching: boolean): Promise<Pick<Stripe.Checkout.SessionCreateParams, "branding_settings" | "custom_text">> {
  // 14/12 (Nathan : « remets la page qui convertissait, même description ») :
  // le texte du 5/12, dernier jour de paiements, sans emojis et avec la garantie
  // actuelle (1 mois, 200 candidatures et 20 jours de connexion de suite).
  const message = [
    // trust : test A/B « confiance » (22/12, lib/ab/trust.ts) ; sinon le texte d'avant.
    trust ? "Paiement sécurisé par Stripe : Stageio ne voit jamais ta carte. Ton accès s'ouvre dès le paiement." : "Paiement sécurisé par Stripe pour Stageio. Ton accès s'ouvre dès le paiement.",
    lifetime
      ? switching
        ? "Paiement unique : ton abonnement actuel s'arrête dès le paiement, plus aucun prélèvement ensuite."
        : "Paiement unique : aucun abonnement, rien à résilier."
      : trust
        ? "Sans engagement : tu arrêtes toi-même depuis ton profil Stageio, et tu gardes l'accès jusqu'à la fin de la période payée."
        : "Sans engagement : tu résilies quand tu veux, depuis ton compte Stageio.",
    // 21/12 : version courte ; les conditions chiffrées sont sur /paiement et dans les CGV.
    "Garantie 1 mois sous conditions (voir les CGV).",
    "En payant, tu acceptes les CGV de Stageio et tu renonces au délai de rétractation, l'accès étant immédiat.",
  ].join(" ");
  return {
    // Fenêtre intégrée (10/12) : fond noir et bouton blanc, comme la fenêtre de
    // l'appli. Réglé sur la session seulement, jamais sur le compte Stripe.
    branding_settings: {
      display_name: "Stageio",
      button_color: embedded ? "#ffffff" : "#0f9c56",
      background_color: embedded ? "#0a0a0a" : "#ffffff",
      border_style: "rounded",
      font_family: "inter",
      // Icône carrée : le logo (public/logo.png) est large, Stripe le déformerait.
      icon: { type: "url", url: `${SITE_URL}/icon.png` },
    },
    custom_text: { submit: { message } },
  };
}

// Si Stripe refuse l'habillage (logo injoignable, réglage refusé), la page de
// paiement s'ouvre quand même, sans lui : jamais de paiement bloqué pour ça.
async function createCheckoutSession(params: Stripe.Checkout.SessionCreateParams, lifetime: boolean, trust: boolean): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  const embedded = params.ui_mode === "embedded_page";
  const switching = params.metadata?.kind === LIFETIME_SWITCH_KIND;
  try {
    return await stripe.checkout.sessions.create({ ...params, ...(await checkoutPresentation(lifetime, embedded, trust, switching)) });
  } catch (err) {
    if (!(err instanceof Stripe.errors.StripeInvalidRequestError)) throw err;
    console.error("startCheckout: habillage Stageio refusé par Stripe, page standard", err.message);
    // Le texte légal (CGV, renonciation à la rétractation) reste affiché.
    const { custom_text } = await checkoutPresentation(lifetime, embedded, trust, switching);
    return stripe.checkout.sessions.create({ ...params, custom_text });
  }
}

// Création de la session Stripe Checkout, commune au bouton de /premium
// (server action) et au lien direct des emails de vente (/premium/go).
export async function startCheckout(
  user: { id: string; email: string | null },
  plan: unknown,
  options: CheckoutOptions = {},
): Promise<{ url: string; clientSecret?: string } | { error: CheckoutError }> {
  const supabase: DbClient = options.guest ? createAdminClient() : await createClient();

  // Stageio Auto n'est plus vendu (26/11, Nathan : « supprime l'abonnement
  // auto, c'est pour ceux qui l'ont déjà pris ») : les abonnés actuels le
  // gardent, aucun nouvel achat ni passage à Auto.
  if (plan === "auto_monthly" || plan === "auto_lifetime") return { error: "auto_closed" };

  // Garde-fou serveur : /premium masque déjà le bouton "Débloquer Premium"
  // pour un profil Premium (voir isPremium() côté page), mais c'est
  // purement cosmétique -- rien n'empêchait cette action elle-même d'être
  // rappelée (deux onglets ouverts, retour arrière/bfcache sur un rendu
  // pré-paiement de /premium) pendant qu'un abonnement Stripe est déjà
  // actif. Stripe n'impose aucune limite "un seul abonnement par client" :
  // sans ce check, ça créait un DEUXIÈME abonnement indépendant sur la
  // même carte -- double prélèvement réel jusqu'à ce que quelqu'un s'en
  // aperçoive. On ne bloque que s'il existe un VRAI abonnement Stripe actif
  // (stripe_subscription_id) : un statut "comp" (accès offert par un code
  // admin, jamais de Stripe derrière) doit au contraire pouvoir souscrire
  // normalement s'il le souhaite. Bug réel trouvé à l'audit du 2026-09-25.
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("stripe_subscription_id, subscription_status, premium_tier, subscription_price_cents, subscription_interval, current_period_end")
    .eq("id", user.id)
    .single();
  // Passage à vie d'un abonné (25/12, lib/stripe/lifetimeSwitch.ts) : depuis /paiement
  // seulement, avec l'offre de Noël ; l'ancien abonnement s'arrête au paiement.
  const replaced =
    options.guest && plan === "lifetime" && (await noel3DeadlineFor(user.id)) !== null ? switchableSubscription(existingProfile) : null;
  if (
    (!replaced && existingProfile?.stripe_subscription_id &&
      (existingProfile.subscription_status === "active" || existingProfile.subscription_status === "trialing")) ||
    // "lifetime" n'a jamais de stripe_subscription_id (paiement unique, pas
    // d'abonnement Stripe) -- check à part : un accès à vie déjà acquis ne
    // doit jamais pouvoir en racheter un second, ni repasser sur le mensuel.
    existingProfile?.subscription_status === "lifetime"
  ) {
    return { error: "already_subscribed" };
  }

  // "plan" est posé par un input hidden dans chaque carte de prix (voir
  // /premium). Formule hebdomadaire retirée le 26/09 (décision produit avec
  // l'associé de Nathan, voir RETENTION_AUDIT.md) : elle générait
  // l'essentiel des paiements en échec observés le 25/09 (petits montants
  // récurrents, clientèle étudiante -- voir l'échange avec Nathan) et le
  // hard paywall rend de toute façon "tester Premium sur une candidature
  // urgente" sans objet. Remplacée par une formule à vie (paiement unique).
  // Formule quotidienne définitivement retirée (demande Nathan du 24/09,
  // après le délai de 24h annoncé le 22/09) : rejetée explicitement plutôt
  // que silencieusement retombée sur le mensuel, au cas où un onglet resté
  // ouvert ou un lien direct tenterait quand même ces anciens plans.
  if (plan === "daily" || plan === "weekly") {
    return { error: "not_configured" };
  }
  // Offre de sortie à 6,99 €/semaine (12/12, lib/ab/exitOffer.ts) : seulement
  // pour la moitié des comptes du test, sinon refusée.
  const isWeeklyExit = plan === "weekly_exit";
  // Formules des funnels Stageia et Jowbly (16/12, lib/funnels/plans.ts) :
  // seulement pour les comptes du funnel correspondant.
  const funnelPlan = isFunnelPlanKey(plan) ? FUNNEL_PLANS[plan] : null;
  if (funnelPlan) {
    const { data: funnelProfile } = await supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle();
    if (!isAdminEmail(user.email) && funnelGroup(user.id, funnelProfile?.created_at) !== funnelPlan.group) return { error: "not_configured" };
  }
  if (isWeeklyExit && exitOfferVariant(user.id) !== "offre") return { error: "not_configured" };
  const isLifetime = plan === "lifetime";
  // Prix de bienvenue (anciens prix) tant que ses 10 minutes ne sont pas
  // écoulées, prix réguliers ensuite (voir lib/pricing/plans.ts). Une minute
  // de marge : un clic à 19:59 garde le prix affiché sur le bouton.
  // Offre 48 h par email (FLASH_OFFER) : prix de bienvenue et accès à vie à
  // 30 € jusqu'à la fin de l'offre du compte (même minute de marge).
  // Test de prix du 29/10 : 9,99 € de bienvenue, 15,99 € ensuite ; une offre
  // ouverte avant le début du test garde 7,99 € (isLegacyOffer).
  const { welcome, flash, legacy } = await welcomeAt(user.id);
  const now = Date.now();
  // Promo accès à vie (30 € au lieu de 39,99 €) : pendant le prix de
  // bienvenue seulement, tant que la promo dure (même minute de marge).
  const promo = isLifetime && (flash || (welcome && now <= LIFETIME_PROMO.endsAt + 60_000));
  // Trimestriel (26/11, 19,99 € depuis le 9/12) : 19,99 € les 3 mois pendant le chrono, 35,20 € ensuite.
  const isQuarterly = plan === "quarterly";
  // Test A/B des prix de bienvenue (12/12) : groupe du compte.
  const group = salePriceGroup(user.id, now);
  const welcomeIds = welcomePriceIdsFor(group);
  // Offre de Noël (24/12) : seulement depuis /paiement, qui affiche ces prix. Une lecture en échec
  // remonte (pas de catch) : jamais un autre prix que celui affiché.
  const noelDeadline = options.guest && isNoel3Plan(plan) ? await noel3DeadlineFor(user.id, now) : null;
  const noel = noelDeadline !== null && isNoel3Plan(plan) ? NOEL3_OFFERS[plan] : null;
  const promo50Deadline = noel ? null : await promo50DeadlineFor(user.id, now).catch(() => null);
  const promoDeadline = noel ? noelDeadline : promo50Deadline ?? (await promo20DeadlineFor(user.id, now).catch(() => null));
  const rawPriceId = noel
    ? noel.priceId
    : funnelPlan
    ? funnelPlan.priceId
    : isWeeklyExit
    ? EXIT_OFFER.priceId
    : promo
    ? LIFETIME_PROMO.priceId
    : welcome
    ? isLifetime
      ? welcomeIds.lifetime
      : isQuarterly
        ? welcomeIds.quarterly
        : legacy
          ? PREVIOUS_MONTHLY_WELCOME.priceId
          : welcomeIds.monthly
    : isLifetime
      ? REGULAR_PRICE_IDS.lifetime
      : isQuarterly
        ? REGULAR_PRICE_IDS.quarterly
        : REGULAR_PRICE_IDS.monthly;
  // .trim() : Stripe rejette un ID avec un espace superflu ("No such
  // price") sans distinguer ça d'un ID réellement invalide -- un simple
  // copier-coller depuis le dashboard Stripe vers Vercel embarque parfois
  // un espace en fin de valeur, invisible dans l'interface. Coûte rien de
  // s'en protéger ici plutôt que de dépendre d'une variable d'env toujours
  // parfaitement propre.
  const priceId = rawPriceId?.trim() || undefined;
  if (!priceId) {
    return { error: "not_configured" };
  }

  const customerId = await getOrCreateStripeCustomer(user.id, user.email, supabase);

  const successUrl = options.guest ? GUEST_SUCCESS_URL : `${SITE_URL}/premium/success?session_id={CHECKOUT_SESSION_ID}`;
  // Fenêtre intégrée : Stripe renvoie sur return_url après le paiement (même
  // page que success_url) ; pas de cancel_url, on ferme la fenêtre.
  const embedded = !!options.embedded && !options.guest;
  const returnPages: Pick<Stripe.Checkout.SessionCreateParams, "ui_mode" | "return_url" | "success_url" | "cancel_url"> = embedded
    ? { ui_mode: "embedded_page", return_url: successUrl }
    : {
        success_url: successUrl,
        // Retour sans payer : droit au paywall, sans repasser par l'engagement.
        cancel_url: options.guest ? options.guest.cancelUrl : `${SITE_URL}/premium?retour=paiement`,
      };
  const session = await createCheckoutSession({
    ...returnPages,
    mode: isLifetime ? "payment" : "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    // Carte uniquement : laissé aux méthodes de paiement dynamiques par
    // défaut de Stripe (qui incluent Link), TOUS les renouvellements en
    // échec constatés le 2026-09-25 payaient via "Link", pas une carte
    // enregistrée directement (voir échange avec Nathan -- décline
    // générique de la banque, payment_intent_generic_payment_failed, sur
    // des abonnements qui renouvelaient pourtant à une date tout à fait
    // normale). Ne corrige pas les abonnements déjà sur Link aujourd'hui
    // (rien à faire côté Checkout pour eux, seul le portail Stripe permet
    // de changer leur moyen de paiement), mais évite d'en créer de
    // nouveaux tant que l'hypothèse Link n'est pas formellement écartée.
    // 28/11 (Nathan : la friction est au paiement) : plus seulement la
    // carte. Configuration Stripe « carte, Apple Pay, Google Pay, Klarna,
    // Revolut Pay, PayPal », SANS Link (voir ci-dessus). Stripe n'affiche
    // que les moyens compatibles avec le mode (Klarna : achat à vie seul).
    // 25/12 : pour les abonnements, retour à la carte seule (avec Apple Pay et
    // Google Pay), affichée directement : la liste de moyens de paiement à
    // trier est arrivée en même temps que la chute des paiements sur mobile.
    // Link reste masqué. Accès à vie : liste complète (Klarna, PayPal, Revolut).
    ...(isLifetime
      ? { payment_method_configuration: STRIPE_PAYMENT_METHOD_CONFIGURATION }
      : { payment_method_types: ["card" as const], wallet_options: { link: { display: "never" as const } } }),
    // session_id transmis à /premium/success : filet de secours qui
    // resynchronise l'abonnement (ou l'achat à vie) à la volée si le
    // webhook Stripe n'est jamais arrivé ou a échoué (voir ce fichier pour
    // le contexte -- un paiement réel resté sans effet, découvert en prod).
    client_reference_id: user.id,
    ...(replaced ? { metadata: { kind: LIFETIME_SWITCH_KIND, supabase_user_id: user.id, replace_subscription: replaced } } : {}),
    // Code STAGE20 (12/12, lib/campaigns/promo20.ts) : -20 % sur le premier
    // paiement, appliqué tout seul pendant 48 h après l'email reçu par ce
    // compte. La session expire à l'échéance (Stripe impose 30 min au moins).
    ...(promoDeadline
      ? {
          // À vie de Noël : 32 €, prix plein, sans coupon.
          ...(noel && !noel.coupon ? {} : { discounts: [{ coupon: noel ? NOEL3_COUPON_ID : promo50Deadline ? PROMO50.couponId : PROMO20.couponId }] }),
          expires_at: Math.floor(Math.max(Math.min(now + 24 * 3_600_000, promoDeadline), now + 31 * 60_000) / 1000),
        }
      : {}),
    ...(isLifetime
      ? {
          // mode "payment" n'a pas de subscription_data -- payment_intent_data
          // est l'équivalent pour y accrocher le même metadata. invoice_creation
          // génère une vraie Facture Stripe pour cet achat ponctuel : sans ça,
          // le webhook invoice.paid (qui crédite le LTV et la commission
          // affilié, voir creditInvoicePayment/creditAffiliateCommission) ne se
          // déclencherait jamais pour un paiement one-shot -- toute la
          // plomberie existante (pensée pour des factures d'abonnement) reste
          // ainsi valable sans dupliquer sa logique pour ce nouveau mode.
          payment_intent_data: { metadata: { supabase_user_id: user.id } },
          invoice_creation: { enabled: true },
        }
      : { subscription_data: { metadata: { supabase_user_id: user.id } } }),
  }, isLifetime, trustVariant(user.id) === "confiance");

  if (embedded ? !session.client_secret : !session.url) return { error: "checkout_failed" };
  // Mesure seulement (tableau « Chemin de Léo » de l'admin), rien de visible.
  // Noté (Chemin de Léo), et relance programmée à +10 min si le paiement
  // n'aboutit pas (annulée par le webhook sinon). Après la redirection.
  // Abonné qui passe à vie : pas de relance (email null).
  // Fenêtre intégrée : pas de page Stripe à rouvrir, la relance ramène aux formules.
  const checkoutUrl = session.url ?? `${SITE_URL}/premium?source=relance_paiement`;
  after(() => recordCheckoutOpened({ userId: user.id, email: replaced ? null : user.email, checkoutUrl, lifetime: isLifetime, welcome, promo, priceId, embedded, sessionId: session.id }));
  return embedded && session.client_secret ? { url: checkoutUrl, clientSecret: session.client_secret } : { url: checkoutUrl };
}

// Prix de bienvenue au moment du clic (10 minutes, ou offre 48 h par email),
// avec une minute de marge : un clic à 9:59 garde le prix affiché.
async function welcomeAt(userId: string): Promise<{ welcome: boolean; flash: boolean; legacy: boolean }> {
  const [welcomeEndsAt, flashEndsAt] = await Promise.all([getWelcomeEndsAt(userId), getFlashEndsAt(userId)]);
  const now = Date.now();
  const flash = flashEndsAt !== null && now <= flashEndsAt + 60_000;
  const welcome = flash || now <= welcomeEndsAt + 60_000;
  return { welcome, flash, legacy: welcome && isLegacyOffer(offerWindowStart(welcomeEndsAt, flashEndsAt, now, 60_000)) };
}

// Formule « Stageio Auto » (24/10) : 17,99 €/mois ou 80 € à vie, ouverte
// aussi aux comptes déjà Premium (c'est une montée en gamme). Depuis le test
// de prix du 29/10, ce sont ses prix de bienvenue (mêmes 10 minutes que le
// Premium, ou l'offre 48 h), puis 28,79 €/mois ou 128 € à vie ; un compte
// déjà Premium n'a plus de prix de bienvenue (le paywall ne lui en montre
// pas) : prix normal.
// - abonné Premium mensuel qui prend l'Auto mensuel : son abonnement passe
//   au prix Auto, au prorata, payé tout de suite avec sa carte enregistrée
//   (et rien ne change si le paiement échoue : pending_if_incomplete) ;
// - abonné Premium mensuel qui prend l'Auto à vie : paiement unique, puis
//   son abonnement s'arrête à la fin de la période déjà payée ;
// - accès à vie Premium : il peut prendre l'Auto, mensuel ou à vie.
// Jamais deux abonnements Auto ; rien ne part tant que la colonne
// premium_tier (SQL du 24/10) n'existe pas.
// Plus appelée depuis le 26/11 (Auto retirée de la vente) ; gardée pour la réouvrir au besoin.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function startAutoCheckout(
  user: { id: string; email: string | null },
  plan: "auto_monthly" | "auto_lifetime",
  supabase: DbClient,
  options: CheckoutOptions,
): Promise<{ url: string } | { error: CheckoutError }> {
  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (error || !profile || !isAutoOfferAvailable(profile)) {
    if (error) console.error("startAutoCheckout: profil illisible", error.message);
    return { error: "not_configured" };
  }
  if (isAutoTier(profile as Profile)) return { error: "already_subscribed" };

  const lifetime = plan === "auto_lifetime";
  const offer = isPremium(profile as Profile) ? { welcome: false, flash: false } : await welcomeAt(user.id);
  const welcome = offer.welcome;
  const prices = welcome ? AUTO_PRICE_IDS : AUTO_REGULAR_PRICE_IDS;
  // Offre 48 h (salve du 5/11) : l'Auto à vie à 63,23 €, même minute de marge.
  const priceId = lifetime ? (offer.flash ? FLASH_OFFER.autoLifetimePriceId : prices.lifetime) : prices.monthly;
  const activeSubscription =
    profile.stripe_subscription_id && (profile.subscription_status === "active" || profile.subscription_status === "trialing")
      ? profile.stripe_subscription_id
      : null;
  const stripe = getStripeClient();

  if (!lifetime && activeSubscription) {
    // Prélevé tout de suite sur la carte enregistrée, sans page Stripe :
    // jamais depuis un lien d'email sans session.
    if (options.guest) return { error: "login_required" };
    try {
      const subscription = await stripe.subscriptions.retrieve(activeSubscription);
      const item = subscription.items.data[0];
      if (!item) return { error: "upgrade_failed" };
      const updated = await stripe.subscriptions.update(activeSubscription, {
        items: [{ id: item.id, price: priceId }],
        proration_behavior: "always_invoice",
        payment_behavior: "pending_if_incomplete",
        metadata: { ...subscription.metadata, tier: "auto" },
      });
      if (updated.pending_update) return { error: "upgrade_failed" };
      await syncSubscriptionToProfile(updated);
      after(() => logAutoUpgrade(user.id, activeSubscription));
      return { url: `${SITE_URL}/premium/success?auto=1` };
    } catch (err) {
      console.error("startAutoCheckout: passage à Auto en échec", err instanceof Error ? err.message : err, { userId: user.id });
      return { error: "upgrade_failed" };
    }
  }

  const customerId = await getOrCreateStripeCustomer(user.id, user.email, supabase);
  const metadata: Record<string, string> = { tier: "auto", supabase_user_id: user.id };
  if (lifetime && activeSubscription) metadata.replace_subscription = activeSubscription;
  const session = await createCheckoutSession({
    mode: lifetime ? "payment" : "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    payment_method_configuration: STRIPE_PAYMENT_METHOD_CONFIGURATION,
    success_url: options.guest ? GUEST_SUCCESS_URL : `${SITE_URL}/premium/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: options.guest ? options.guest.cancelUrl : `${SITE_URL}/premium?retour=paiement`,
    client_reference_id: user.id,
    metadata,
    ...(lifetime
      ? { payment_intent_data: { metadata: { supabase_user_id: user.id, tier: "auto" } }, invoice_creation: { enabled: true } }
      : { subscription_data: { metadata: { supabase_user_id: user.id, tier: "auto" } } }),
  }, lifetime, false);
  if (!session.url) return { error: "checkout_failed" };
  // Mesure seulement : la relance « paiement pas finalisé » parle des prix
  // Premium, elle n'est pas programmée pour l'offre Auto.
  after(async () => {
    await createAdminClient()
      .from("user_events")
      .insert({ user_id: user.id, event_type: "checkout_opened", metadata: { plan: plan, welcome, promo: lifetime && offer.flash, priceId, reminderEmailId: null } });
  });
  return { url: session.url };
}

async function logAutoUpgrade(userId: string, subscriptionId: string) {
  await createAdminClient().from("user_events").insert({ user_id: userId, event_type: "auto_plan_purchased", metadata: { subscriptionId, mode: "upgrade" } });
}
