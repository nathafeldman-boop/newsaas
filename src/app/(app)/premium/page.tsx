import Link from "next/link";
import { CONSENT_AGE, ageOn } from "@/lib/schoolStage/levels";
import { ParentPaysCheck } from "@/components/premium/ParentPaysCheck";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { logServerEvent } from "@/lib/analytics/logServerEvent";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isAutoTier, isPremium } from "@/lib/subscription/isPremium";
import { AutoPlanCard } from "@/components/premium/AutoPlanCard";
import { isAutoOfferAvailable } from "@/lib/subscription/autoAvailability";
import { AUTO_DAILY_LIMIT } from "@/lib/pricing/plans";
import { refreshStaleSubscription } from "@/lib/stripe/refreshStaleSubscription";
import { createPortalSessionAction } from "./actions";
import { PricingSelector } from "@/components/premium/PricingSelector";
import { scheduleExitPromo } from "@/lib/campaigns/promo20Exit";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { funnelGroup } from "@/lib/ab/funnel";
import { StageiaPaywall, JowblyPaywall } from "@/components/funnels/FunnelPaywalls";
import { embeddedCheckoutEnabled } from "@/lib/ab/checkout";
import { getWelcomeState } from "@/lib/pricing/welcome";
import { lifetimeOfferFor, salePriceGroup, priceSheet } from "@/lib/pricing/plans";
import { exitOfferVariant } from "@/lib/ab/exitOffer";
import { titleVariant } from "@/lib/ab/title";
import { trustVariant } from "@/lib/ab/trust";
import { PaywallSimple } from "@/components/premium/PaywallSimple";
import { loadPaywallPreview, type PaywallPreviewData } from "@/lib/premium/paywallPreview";
import { SITE_URL } from "@/lib/site";
import { isChristmasTime } from "@/components/premium/ChristmasBanner";
import { GiftUnwrap } from "@/components/premium/GiftUnwrap";
import { requestNow } from "@/lib/applications/status";
import { FEATURED_REVIEWS } from "@/lib/premium/paywallHero";
import { getPublicTestimonials } from "@/lib/reviews/publicStats";
import { GuaranteeCard, type GuaranteePhase } from "@/components/premium/GuaranteeCard";
import { getGuarantee48Status, getGuaranteeStatus, type GuaranteeStatus } from "@/lib/premium/refundGuarantee";
import { Guarantee48Card } from "@/components/premium/Guarantee48Card";
import { getTrustCount } from "@/lib/premium/trustCount";
import { noel3DeadlineFor } from "@/lib/campaigns/noel3";
import { goSignature } from "@/lib/premium/goLink";

import { painCopy, primaryContract } from "@/lib/premium/painCopy";
import type { ContractType } from "@/types/database";


const ERROR_MESSAGES: Record<string, string> = {
  parent: "Coche « Oui, c'est un de mes parents qui paie » pour continuer.",
  not_configured: "Le paiement n'est pas encore configuré, réessaie plus tard.",
  checkout_failed: "Impossible de démarrer le paiement, réessaie.",
  no_subscription: "Aucun abonnement actif à gérer.",
  already_subscribed: "Tu as déjà un abonnement Premium actif — gère-le avec le bouton ci-dessous plutôt que d'en recréer un.",
  auto_closed: "Stageio Auto n'est plus proposé. Les formules Premium ci-dessous donnent accès à toutes les offres et aux outils.",
  upgrade_failed: "Le passage à Stageio Auto n'a pas pu se faire (paiement refusé ou carte à mettre à jour). Rien n'a changé sur ton abonnement.",
};

const BLOCKED_NOTICES = {
  swipe_like: "Liker une offre est réservé aux membres Premium.",
  swipe_limit: "Ton essai gratuit de 3 swipes est terminé.",
  swipe_apply: "Candidater est réservé aux membres Premium.",
} as const;

const BENEFITS = [
  { label: "Liker & mettre en favori" },
  { label: "Candidatures illimitées" },
  { label: "Une lettre de motivation par offre, sans IA" },
  { label: "Ton CV à partir de modèles" },
];

// Les 4 avantages en grille 2x2 (maquette de Nathan, 26/09), sous les prix
// depuis le 28/10 (Nathan : « tu les mets en dessous des prix »).
function BenefitsGrid() {
  // Liste cochée « Ce que tu débloques » (26/11, comme le paywall TrendSaaS envoyé par Nathan).
  return (
    <section style={{ marginTop: 22 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Ce que tu débloques</h2>
      <div className="flex flex-col gap-2">
        {BENEFITS.map((b) => (
          <div
            key={b.label}
            className="flex items-center gap-3"
            style={{ padding: "13px 14px", borderRadius: 16, border: "1px solid var(--color-divider)", background: "var(--color-surface)" }}
          >
            <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="9.5" />
              <path d="M8 12.3l2.7 2.7L16 9.6" />
            </svg>
            <span style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.3 }}>{b.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// Garantie remboursé d'un compte Premium (null si aucune) et où en est sa
// fenêtre de demande. Hors du composant : l'heure courante n'est lue
// qu'ici, jamais pendant le rendu.
async function loadGuarantee(
  userId: string,
  profile: Parameters<typeof getGuaranteeStatus>[1],
): Promise<{ status: GuaranteeStatus; phase: GuaranteePhase } | null> {
  try {
    const status = await getGuaranteeStatus(userId, profile);
    if (!status) return null;
    const now = Date.now();
    const phase: GuaranteePhase = now < status.opensAt.getTime() ? "before" : now <= status.closesAt.getTime() ? "open" : "closed";
    return { status, phase };
  } catch (err) {
    console.error("PremiumPage: guarantee status failed", err, { userId });
    return null;
  }
}

const PREVIEW_TIMEOUT_MS = 1500;

async function loadPreviewQuickly(...args: Parameters<typeof loadPaywallPreview>): Promise<PaywallPreviewData | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), PREVIEW_TIMEOUT_MS);
  });
  try {
    return await Promise.race([loadPaywallPreview(...args), timeout]);
  } catch (err) {
    console.error("PremiumPage: offers preview failed", err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function PremiumPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; source?: string; refund?: string; retour?: string; offre?: string; funnel?: string }>;
}) {
  const { error, source, refund, retour, offre, funnel: funnelParam } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/premium");

  // select("*") : premium_tier (formule Auto, SQL du 24/10) n'existe pas
  // forcément encore ; le nommer ferait échouer toute la lecture.
  const { data: rawProfile } = await supabase.from("profiles").select("*").eq("id", user.id).single();

  const profile = rawProfile ? await refreshStaleSubscription(rawProfile) : rawProfile;
  const premium = isPremium(profile);
  // Hard paywall + essai gratuit de 3 swipes (26/09, revu le 28/09 -- voir
  // RETENTION_AUDIT.md et FREE_SWIPE_LIMIT dans SwipeDeck.tsx) : SwipeDeck
  // redirige ici avec "?source=" dès qu'un compte gratuit tente une action
  // réservée (like, candidature, ou "pass" une fois l'essai gratuit épuisé),
  // pour afficher un rappel contextuel plutôt qu'un vague "swipes épuisés".
  // "swipe_limit" = essai gratuit de 3 swipes consommé (distinct de
  // swipe_like/swipe_apply, toujours bloqués indépendamment du quota).
  const blockedAction = source === "swipe_like" || source === "swipe_limit" || source === "swipe_apply";
  // Un abonnement dont le renouvellement a échoué (carte à ré-authentifier,
  // refusée, expirée...) passe en "past_due" côté Stripe -- isPremium()
  // l'exclut à raison (accès effectivement coupé), mais avant ce correctif
  // ça renvoyait la personne directement sur la page d'ACQUISITION (choisir
  // une offre, payer), sans un mot sur le fait qu'elle a déjà un abonnement
  // à réparer plutôt qu'à en recréer un. Le seul chemin visible était donc
  // de repasser par un tout nouveau paiement -- risque réel de double
  // abonnement actif si l'ancien finit par se rétablir tout seul (retries
  // automatiques Stripe). Trouvé le 2026-09-25 suite à un pic de
  // renouvellements en échec signalé par Nathan.
  // Moins de 15 ans d'après la date de naissance, quelle que soit la classe
  // (Nathan, 18/11) : une case « c'est un parent qui paie » avant de payer.
  const under15 = !premium && (ageOn(profile?.birth_date) ?? 99) < CONSENT_AGE;
  const paymentIssue =
    !premium &&
    (profile?.subscription_status === "past_due" || profile?.subscription_status === "incomplete");

  // A reçu l'email de Noël (24/12) : mêmes prix que l'email, sur /paiement. Lecture en échec : le paywall habituel.
  if (!premium && !paymentIssue && !under15 && (await noel3DeadlineFor(user.id).catch(() => null)) !== null) {
    const signature = goSignature(user.id);
    if (signature) {
      const viewerId = user.id;
      after(() => logServerEvent(createAdminClient(), viewerId, "paywall_viewed", { source: source ?? null, variant: "noel3" }));
      redirect(`/paiement?plan=choix&${signature}`);
    }
  }

  // Prix de bienvenue : 10 min à compter du premier affichage de cette page
  // (lu avant d'enregistrer l'affichage en cours).
  // Offre 48 h par email (FLASH_OFFER) : prix de bienvenue et accès à vie à
  // 30 € jusqu'à la fin de l'offre du compte.
  const welcome = !premium && !paymentIssue ? await getWelcomeState(user.id) : null;
  const lifetimeOffer = welcome ? lifetimeOfferFor(welcome.flashEndsAt) : null;
  // Test de prix du 29/10 : une offre ouverte avant garde 7,99 €/mois.
  const prices = priceSheet(welcome?.legacy ?? false, salePriceGroup(user.id));

  const guarantee = premium && profile ? await loadGuarantee(user.id, profile) : null;
  const guarantee48 =
    premium && profile
      ? await getGuarantee48Status(user.id, profile).catch((err: unknown) => {
          console.error("PremiumPage: guarantee 48h status failed", err, { userId: user.id });
          return null;
        })
      : null;

  // Vrais avis approuvés (26/11, bloc avis du paywall) : rien si aucun.
  const onPaywall = !premium && !paymentIssue;
  const [dbTestimonials, members, preview] = onPaywall
    ? await Promise.all([
        getPublicTestimonials(6).catch(() => []),
        getTrustCount().catch(() => 0),
        // Ses vraies offres (22/12). Lecture en échec ou trop lente : la page s'affiche sans.
        loadPreviewQuickly(supabase, profile ?? {}),
      ])
    : [[], 0, null];
  // Avis du paywall : 5 étoiles seulement, ceux des membres qui ont trouvé (27/11) en premier.
  // Peur (Nathan, 25/11 : « accentue la peur des étudiants ») : le délai et
  // ce qu'on perd à attendre, selon le contrat cherché. Faits vrais
  // seulement (lib/premium/painCopy.ts).
  const lookingFor = (profile?.looking_for ?? null) as ContractType[] | null;
  const pain = painCopy(lookingFor);
  const contract = primaryContract(lookingFor);
  // En premier, les avis qui parlent du contrat cherché.
  const word = { alternance: "alternance", stage: "stage", stage_scolaire: "stage", cdi: "CDI", cdd: "entretiens" }[contract];
  const allReviews = [...FEATURED_REVIEWS, ...dbTestimonials.filter((t) => t.rating === 5)];
  const testimonials = [...allReviews.filter((r) => r.quote.includes(word)), ...allReviews.filter((r) => !r.quote.includes(word))].slice(0, 4);
  const headline =
    contract === "cdi" ? "Trouve ton CDI plus efficacement." : contract === "cdd" ? "Trouve ton CDD plus efficacement." : contract === "alternance" ? "Trouve ton alternance plus efficacement." : "Trouve ton stage plus efficacement.";

  // Mesure seulement (tableau « Chemin de Léo » de l'admin), rien de visible.
  // « simple_confiance » : montant et suite sous le bouton, avis et créateur du site (22/12) ; « simple_noel » : urgence de Noël et preuves de confiance (22/12) ; « simple » : page du 22/12 (1 mois coché, sans écrans avant) ; « mensuel » : celle d'avant.
  // Test A/B depuis le 22/12 : une moitié « simple_confiance », l'autre « simple_noel » (lib/ab/trust.ts).
  const trust = trustVariant(user.id) === "confiance";
  const variant = trust ? "simple_confiance" : "simple_noel";
  // Titre de la page (test du 30/12, lib/ab/title.ts), indépendant du test « confiance ».
  const title = titleVariant(user.id);
  if (!premium && !paymentIssue) {
    const viewerId = user.id;
    after(async () => {
      await logServerEvent(createAdminClient(), viewerId, "paywall_viewed", { source: source ?? null, variant, title });
      // 13/12 : relance -20 % 20 min plus tard (une fois par compte, annulée si la personne paie).
      await scheduleExitPromo(viewerId).catch((err) => console.error("scheduleExitPromo", err));
    });
  }

  // Funnels Stageia et Jowbly (test du 16/12) : leur paywall, mêmes formules et mêmes prix.
  const funnel = isAdminEmail(user.email) && (funnelParam === "stageia" || funnelParam === "jowbly") ? funnelParam : funnelGroup(user.id, profile?.created_at);
  if (!premium && !paymentIssue && (funnel === "stageia" || funnel === "jowbly")) {
    const { count: onlineOffers } = await supabase.from("offers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("seo_only", false);
    return funnel === "stageia" ? <StageiaPaywall offers={onlineOffers ?? null} trust={await getTrustCount().catch(() => 0)} /> : <JowblyPaywall offersOnline={onlineOffers ?? null} />;
  }

  // Papier cadeau à l'ouverture (23/12) : seulement quand il y a un vrai cadeau derrière (prix de Noël en cours),
  // pas aux moins de 15 ans, ni au retour du paiement ou après une erreur.
  const christmas = isChristmasTime(requestNow());
  const unwrap = onPaywall && christmas && (welcome?.active ?? false) && !under15 && !error && !retour;

  // Lien à envoyer à un parent (25/12) : page /paiement signée, sans connexion.
  const student = !!profile?.school_stage || (ageOn(profile?.birth_date) ?? 99) < 18;
  const parentSignature = onPaywall ? goSignature(user.id) : "";
  const parentLink = parentSignature ? `${SITE_URL}/paiement?plan=choix&pour=parent&${parentSignature}` : null;

  const pricing = (
            <PricingSelector
              userId={user.id}
              embeddedCheckout={embeddedCheckoutEnabled(user.id)}
              benefits={<BenefitsGrid />}
              welcomeEndsAt={welcome?.endsAt ?? null}
              welcomeActive={welcome?.active ?? false}
              lifetimeOffer={lifetimeOffer}
              prices={prices}
              exitOffer={exitOfferVariant(user.id) === "offre"}
              trust={trust}
              exitOfferAtStart={retour === "paiement" || offre === "decouverte"}
              lifetimeAvailable
              autoAvailable={isAutoOfferAvailable(profile)}
              initialOffer={offre === "auto" ? "auto" : "premium"}
              errorMessage={error ? (ERROR_MESSAGES[error] ?? "Une erreur est survenue.") : null}
            />
  );

  return (
    // Paywall : plein écran sur ordinateur, sans la barre à gauche (Nathan, 28/10 ; voir globals.css).
    <div className="mx-auto flex max-w-md flex-1 items-center py-6" data-paywall-fullscreen={premium ? undefined : ""}>
      <div
        className="flex w-full flex-col"
        style={{
          minWidth: 0,
          padding: "28px 22px",
          background: "linear-gradient(180deg,#f7fbfa 0%,var(--color-bg) 45%,#e2f0ee 100%)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
      {premium ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center animate-in">
          <div
            aria-hidden
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: "var(--color-accent-100)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 20,
            }}
          >
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
              <path
                d="M20 6L9 17l-5-5"
                stroke="var(--color-accent-700)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Tu es Premium</h1>
          <p
            style={{
              fontSize: 14,
              lineHeight: 1.55,
              maxWidth: "28ch",
              margin: "8px 0 0",
              color: "color-mix(in srgb, var(--color-text) 62%, transparent)",
            }}
          >
            Like, favoris, candidatures illimitées et audit CV sont débloqués.
          </p>
          {guarantee && <GuaranteeCard status={guarantee.status} phase={guarantee.phase} refund={refund ?? null} />}
          {guarantee48 && <Guarantee48Card status={guarantee48} refund={refund ?? null} now={requestNow()} />}
          {error && ERROR_MESSAGES[error] && (
            <p className="tag tag-accent-2" style={{ marginTop: 16, padding: "10px 14px", fontSize: 13, display: "block", lineHeight: 1.5 }}>
              {ERROR_MESSAGES[error]}
            </p>
          )}
          {isAutoTier(profile) ? (
            <p className="tag tag-accent" style={{ marginTop: 20, padding: "10px 16px", fontSize: 13.5, display: "block", lineHeight: 1.5 }}>
              Stageio Auto est actif : tes likes envoient ta candidature ({AUTO_DAILY_LIMIT} par jour).{" "}
              <Link href="/boite" style={{ fontWeight: 700 }}>
                Ma boîte
              </Link>
            </p>
          ) : (
            isAutoOfferAvailable(profile) && (
              <div style={{ width: "100%", maxWidth: 420, textAlign: "left" }}>
                <AutoPlanCard
                  context={profile?.subscription_status === "lifetime" ? "upgrade_lifetime" : "upgrade_monthly"}
                  userId={user.id}
                />
              </div>
            )
          )}
          {/* Gestion et résiliation de l'abonnement : depuis le Profil
              (Nathan, 25/10 : le lien d'ici menait trop vite à la
              résiliation). */}
          {profile?.subscription_status === "lifetime" && (
            <p
              className="tag tag-accent"
              style={{ marginTop: 28, padding: "10px 16px", fontSize: 13.5 }}
            >
              Accès à vie — paiement unique, rien à gérer ni à renouveler.
            </p>
          )}
        </div>
      ) : paymentIssue ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center animate-in">
          <div
            aria-hidden
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: "var(--color-accent-2-100)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 20,
              fontSize: 28,
            }}
          >
           
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Souci avec ton paiement</h1>
          <p
            style={{
              fontSize: 14,
              lineHeight: 1.55,
              maxWidth: "30ch",
              margin: "8px 0 0",
              color: "color-mix(in srgb, var(--color-text) 62%, transparent)",
            }}
          >
            Le renouvellement de ton abonnement Premium n&apos;a pas abouti (carte à
            réautoriser, refusée ou expirée). Ton accès Premium est suspendu en attendant —
            mets à jour ta carte pour le récupérer, sans repayer depuis zéro.
          </p>
          <form action={createPortalSessionAction} className="w-full">
            <button
              type="submit"
              className="btn btn-primary btn-block"
              style={{ height: 50, borderRadius: 999, fontSize: 15, fontWeight: 700, marginTop: 24 }}
            >
              Mettre à jour ma carte
            </button>
          </form>
          <p style={{ fontSize: 12.5, margin: "14px 0 0", color: "color-mix(in srgb, var(--color-text) 55%, transparent)" }}>
            Un souci persiste ? <a href="mailto:contact@stageio.fr">contact@stageio.fr</a>
          </p>
        </div>
      ) : (
        <>
          {unwrap && <GiftUnwrap />}
          <PaywallSimple
            fallbackHeadline={headline}
            newTitle={title === "candidatures"}
            preview={preview}
            notice={blockedAction ? BLOCKED_NOTICES[source] : null}
            welcomeEndsAt={welcome?.endsAt ?? null}
            welcomeActive={welcome?.active ?? false}
            flash={lifetimeOffer?.kind === "flash"}
            reviews={testimonials}
            christmas={christmas}
            calm={under15}
            prices={prices}
            members={members}
            pain={pain}
            trust={trust}
            parentLink={parentLink}
            student={student}
            pricing={under15 ? <ParentPaysCheck>{pricing}</ParentPaysCheck> : pricing}
          />
        </>
      )}
      </div>
    </div>
  );
}
