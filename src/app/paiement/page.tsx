import Link from "next/link";
import type { Metadata } from "next";
import { verifyGoParams } from "@/lib/premium/goLink";
import { GO_CHOICE, GO_CHOICE_PLANS, goPlanOffer, isGoCheckoutPlan, maskEmail, type GoCheckoutPlan, type GoPlanOffer } from "@/lib/premium/goOffer";
import { getWelcomeState } from "@/lib/pricing/welcome";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAutoTier, isPremium } from "@/lib/subscription/isPremium";
import { switchableSubscription } from "@/lib/stripe/lifetimeSwitch";
import { isAutoOfferAvailable } from "@/lib/subscription/autoAvailability";
import { payFromEmailLinkAction } from "./actions";
import { PayFacts, membersLabel, type TrustPlan } from "@/components/premium/PaywallBlocks";
import { FEATURED_REVIEWS } from "@/lib/premium/paywallHero";
import { trustVariant } from "@/lib/ab/trust";
import { getTrustCount } from "@/lib/premium/trustCount";
import { AutoSubmit } from "@/components/premium/AutoSubmit";
import { formatParis, GUARANTEE_1M_TEXT } from "@/lib/premium/guaranteeTerms";
import { promo20DeadlineFor, PROMO20 } from "@/lib/campaigns/promo20";
import { promo50DeadlineFor, PROMO50 } from "@/lib/campaigns/promo50";
import { noel3DeadlineFor } from "@/lib/campaigns/noel3";
import { isNoel3Plan, NOEL3_OFFERS, NOEL3_PERCENT, NOEL3_PLANS, noel3GoOffer } from "@/lib/campaigns/noel3Offer";
import { euroAmount } from "@/lib/pricing/plans";
import { centsText, discountedCents } from "@/lib/pricing/discount";

// Lien de paiement d'un email ouvert sans être connecté (6/11, voir
// /premium/go et lib/premium/goLink.ts) : la formule, son prix, et un bouton
// vers le paiement Stripe du compte. Rien n'est enregistré à l'affichage
// (robots antispam) : seul l'envoi du formulaire ouvre le paiement et le délai
// de l'offre (le bouton, ou le navigateur tout seul pour les emails promo, auto=1).
export const metadata: Metadata = {
  title: "Ton paiement Stageio",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  already_subscribed: "Ce compte a déjà Premium. Connecte-toi pour en profiter.",
  login_required: "Pour cette formule, connecte-toi d'abord.",
  not_configured: "Cette formule n'est pas disponible pour le moment.",
  checkout_failed: "Le paiement n'a pas pu s'ouvrir, réessaie.",
  upgrade_failed: "Le paiement n'a pas pu s'ouvrir, réessaie.",
};

type Search = { plan?: string; u?: string; e?: string; s?: string; error?: string; retour?: string; auto?: string; pour?: string };

// until : fin du prix remisé, seulement quand le prix lui-même tient jusque-là (RETOUR50).
type Promo = { code: string | null; percent: number; until: number | null };

// Emails promo, avant que la page soit prête (téléphone lent) : un clic sur le
// bouton part tout de suite ; AutoSubmit le sait et n'ouvre pas un 2e paiement.
const EARLY_GUARD = `(function(){var at=0;function g(e){if(e.target.id!=="pay-form")return;if(at){e.preventDefault();e.stopPropagation()}else at=Date.now()}document.addEventListener("submit",g,true);window.stageioEarlyPay=function(){document.removeEventListener("submit",g,true);return at}})()`;

const muted = "color-mix(in srgb, var(--color-text) 64%, transparent)";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col" data-pay-page="">
      <nav className="nav mx-auto max-w-[1200px]">
        <Link href="/" className="nav-brand" style={{ textDecoration: "none", color: "inherit" }}>
          Stageio
        </Link>
      </nav>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">{children}</div>
    </div>
  );
}

function LoginInstead({ title, text, next }: { title: string; text: string; next: string }) {
  return (
    <Shell>
      <div className="text-center">
        <h1 style={{ fontSize: 22, margin: 0 }}>{title}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.55, margin: "10px 0 0", color: muted }}>{text}</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn btn-primary" style={{ marginTop: 20 }}>
          Me connecter
        </Link>
      </div>
    </Shell>
  );
}

async function loadAccount(userId: string) {
  const admin = createAdminClient();
  const [{ data: profile }, { data: auth }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", userId).maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);
  return { profile, email: auth?.user?.email ?? null };
}

type Signed = { u?: string; e?: string; s?: string };

// Une formule : prix, délai de l'offre, avantages et bouton « Payer ».

function OfferCard({ plan, offer, signed, highlight, promo }: { plan: GoCheckoutPlan; offer: GoPlanOffer; signed: Signed; highlight: boolean; promo: Promo | null }) {
  const { minutesLeft } = offer;
  // Code STAGE20 (12/12) : -20 % sur ce premier paiement, appliqué par Stripe.
  // Même calcul que Stripe, en centimes (4,99 € et non 5 €).
  const discounted = promo ? centsText(discountedCents(Math.round(euroAmount(offer.price) * 100), promo.percent)) : null;
  return (
    <div
      style={{
        padding: "22px 20px",
        background: highlight ? "linear-gradient(180deg,#f7fbfa 0%,var(--color-bg) 45%,#e2f0ee 100%)" : "var(--color-bg)",
        border: highlight ? "2px solid var(--color-accent)" : "1px solid color-mix(in srgb, var(--color-text) 14%, transparent)",
        borderRadius: "var(--radius-lg)",
        boxShadow: highlight ? "var(--shadow-lg)" : "none",
      }}
    >
      {(promo || offer.badge) && (
        <p className="tag tag-accent" style={{ margin: "0 auto", display: "table", padding: "5px 12px", fontSize: 12.5, fontWeight: 700 }}>
          {promo ? promo.code ? `-${promo.percent} % : code ${promo.code} appliqué` : `Prix de Noël : -${promo.percent} %` : offer.badge}
        </p>
      )}
      <h2 style={{ fontSize: 22, margin: "10px 0 0", textAlign: "center" }}>{offer.title}</h2>
      <p style={{ margin: "8px 0 0", textAlign: "center" }}>
        <span style={{ fontSize: 38, fontWeight: 800 }}>{discounted ?? offer.price}</span>
        {offer.perMonth && <span style={{ fontSize: 15, color: muted }}>{discounted ? " le premier mois" : " / mois"}</span>}
        {offer.unit === "semaine" && <span style={{ fontSize: 15, color: muted }}>{discounted ? " la première semaine" : " / semaine"}</span>}
        {offer.unit === "3 mois" && <span style={{ fontSize: 15, color: muted }}>{discounted ? " les 3 premiers mois" : " / 3 mois"}</span>}
      </p>
      {discounted && (offer.perMonth || offer.unit) && (
        <p style={{ fontSize: 15, margin: "4px 0 0", textAlign: "center", fontWeight: 600 }}>
          Puis {offer.price} / {offer.unit ?? "mois"}, sans engagement
        </p>
      )}
      {promo?.until && (
        <p style={{ fontSize: 13.5, margin: "6px 0 0", textAlign: "center", fontWeight: 600, color: "var(--color-accent-700)" }}>
          Offre valable jusqu&apos;au {formatParis(new Date(promo.until))}
        </p>
      )}
      {minutesLeft !== null && !promo?.until && (
        <p style={{ fontSize: 13.5, margin: "6px 0 0", textAlign: "center", fontWeight: 600, color: "var(--color-accent-700)" }}>
          {minutesLeft > 120 && offer.endsAt ? `Ce prix tient jusqu'au ${formatParis(new Date(offer.endsAt))}` : `Ce prix tient encore ${minutesLeft} minute${minutesLeft > 1 ? "s" : ""}`}
          {offer.regular && (
            <span style={{ fontWeight: 400, color: muted }}>
              {" "}
              · ensuite {offer.regular}
              {offer.perMonth ? " / mois" : offer.unit ? ` / ${offer.unit}` : ""}
            </span>
          )}
        </p>
      )}
      <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "flex", flexDirection: "column", gap: 7 }}>
        {offer.benefits.map((b) => (
          <li key={b} style={{ fontSize: 14.5, display: "flex", gap: 8 }}>
            <span aria-hidden style={{ color: "var(--color-accent)", fontWeight: 800 }}>
              ✓
            </span>
            {b}
          </li>
        ))}
      </ul>
      <form action={payFromEmailLinkAction} id="pay-form" style={{ marginTop: 18 }}>
        <input type="hidden" name="plan" value={plan} />
        <input type="hidden" name="u" value={signed.u} />
        <input type="hidden" name="e" value={signed.e} />
        <input type="hidden" name="s" value={signed.s} />
        <button type="submit" className={highlight ? "btn btn-primary" : "btn btn-secondary"} style={{ width: "100%", fontSize: 16, padding: "14px 18px" }}>
          Payer {discounted ?? offer.price} avec Stripe
        </button>
      </form>
      <p style={{ fontSize: 12.5, lineHeight: 1.5, margin: "10px 0 0", textAlign: "center", color: muted }}>{offer.note}</p>
    </div>
  );
}

export default async function PaiementPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { plan, u, e, s, error, retour, auto: autoParam, pour } = await searchParams;
  const userId = verifyGoParams({ u, e, s });
  // Sans formule (lien « choix » des emails nouvelles offres) : le mensuel et l'accès à vie.
  const choicePlans: readonly GoCheckoutPlan[] | null = isGoCheckoutPlan(plan) ? [plan] : !plan || plan === GO_CHOICE ? GO_CHOICE_PLANS : null;
  if (!userId || !choicePlans) {
    return <LoginInstead title="Ce lien de paiement a expiré" text="Connecte-toi pour voir les offres Premium de ton compte." next="/premium" />;
  }

  const { profile, email } = await loadAccount(userId);
  if (!profile) {
    return <LoginInstead title="Compte introuvable" text="Connecte-toi pour voir les offres Premium." next="/premium" />;
  }
  // Offre de Noël (email du 24/12) : mêmes prix que l'email, les 3 formules au choix.
  const noelUntil = await noel3DeadlineFor(userId);
  const plans = noelUntil !== null && !isGoCheckoutPlan(plan) ? NOEL3_PLANS : choicePlans;
  const auto = plans.includes("auto_lifetime");
  // Abonné qui passe à vie au prix de Noël : même condition qu'au paiement.
  const switching = noelUntil !== null && plan === "lifetime" && switchableSubscription(profile) !== null;
  if (auto ? isAutoTier(profile) : isPremium(profile) && !switching) {
    return <LoginInstead title={auto ? "Tu as déjà Stageio Auto" : "Tu as déjà Premium"} text="Connecte-toi pour en profiter." next="/swipe" />;
  }
  if (auto && !isAutoOfferAvailable(profile)) {
    return <LoginInstead title="Offre indisponible" text={ERRORS.not_configured} next="/premium" />;
  }

  // Compte déjà Premium qui prend l'Auto : prix normal, comme au paywall.
  const welcome = isPremium(profile) ? null : await getWelcomeState(userId);
  const noelPromo: Promo | null = noelUntil !== null ? { code: null, percent: NOEL3_PERCENT, until: noelUntil } : null;
  const offers = plans.map((p) => {
    const base = goPlanOffer(p, welcome);
    const offer = noelPromo && isNoel3Plan(p) ? noel3GoOffer(base, p) : base;
    return { plan: p, offer: switching ? { ...offer, note: "Paiement unique. Ton abonnement actuel s'arrête dès le paiement : plus aucun prélèvement ensuite." } : offer };
  });
  const promo50Until = await promo50DeadlineFor(userId).catch(() => null);
  const promo: Promo | null =
    promo50Until !== null
      ? { code: PROMO50.code, percent: PROMO50.percent, until: promo50Until }
      : (await promo20DeadlineFor(userId).catch(() => null)) !== null
        ? { code: PROMO20.code, percent: PROMO20.percent, until: null }
        : null;
  // La formule à vie de Noël est à prix plein (32 €) : pas de remise affichée.
  const promoFor = (p: GoCheckoutPlan): Promo | null => (noelPromo && isNoel3Plan(p) ? (NOEL3_OFFERS[p].coupon ? noelPromo : null) : promo);
  const account = maskEmail(email);
  const signed = { u, e, s };
  // Ce qui rassure avant Stripe (22/12) : montant et suite, un vrai avis, le nombre d'inscrits. Une moitié des comptes (lib/ab/trust.ts).
  const trust = trustVariant(userId) === "confiance";
  const trustPlan: TrustPlan | null = trust && offers.length === 1 && (plan === "monthly" || plan === "quarterly" || plan === "lifetime") ? plan : null;
  const fullPrice = offers[0].offer.price;
  const firstPromo = promoFor(offers[0].plan);
  const paidToday = firstPromo ? centsText(discountedCents(Math.round(euroAmount(fullPrice) * 100), firstPromo.percent)) : fullPrice;
  const members = trust ? membersLabel(await getTrustCount().catch(() => 0)) : null;
  const review = FEATURED_REVIEWS[0];
  // Bouton d'un email promo : Stripe s'ouvre tout seul (jamais au retour de Stripe ni après une erreur).
  const autoOpen = autoParam === "1" && offers.length === 1 && !error && !retour;

  return (
    <Shell>
      {autoOpen && (
        <>
          <script dangerouslySetInnerHTML={{ __html: EARLY_GUARD }} />
          <AutoSubmit formId="pay-form" once={`${plan}:${s}`} />
        </>
      )}
      {retour && !error && (
        <p style={{ fontSize: 13.5, margin: "0 0 14px", color: muted, textAlign: "center" }}>Ton offre t&apos;attend encore ici.</p>
      )}
      {offers.length > 1 && (
        <h1 style={{ fontSize: 24, margin: "0 0 16px", textAlign: "center" }}>{pour === "parent" ? "On vous a envoyé ce lien pour payer Stageio Premium" : "Postule à toutes les offres qui te plaisent"}</h1>
      )}
      {pour !== "parent" && offers.length > 1 && (
        <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: "-6px 0 18px", textAlign: "center", color: muted }}>
          Ne passe plus tes soirées à réécrire la même lettre : elle est préparée pour chaque offre. Toi, tu relis et tu envoies.
        </p>
      )}
      {pour === "parent" && offers.length > 1 && (
        <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: "0 0 18px", color: muted }}>
          Stageio aide à trouver un stage, une alternance ou un premier emploi. Voir les offres est gratuit ; Premium permet d&apos;y répondre sans limite. Vous
          choisissez la formule et payez chez Stripe : l&apos;accès s&apos;ouvre aussitôt{account ? ` sur le compte ${account}` : ""}. Une question ? contact@stageio.fr
        </p>
      )}
      {error && (
        <p className="tag tag-accent-2" style={{ margin: "0 0 14px", padding: "10px 14px", fontSize: 13, display: "block", lineHeight: 1.5 }}>
          {ERRORS[error] ?? ERRORS.checkout_failed}
        </p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {offers.map(({ plan: p, offer }, i) => (
          <OfferCard key={p} plan={p} offer={offer} signed={signed} highlight={i === 0} promo={promoFor(p)} />
        ))}
      </div>
      {trustPlan && <PayFacts plan={trustPlan} price={paidToday} nextPrice={fullPrice} />}
      {trust && (
        <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: "16px 0 0", textAlign: "center" }}>
          « {review.quote} » <strong>{review.author}</strong>
          {members && <span style={{ display: "block", marginTop: 2, color: muted }}>{members} sur Stageio</span>}
        </p>
      )}
      <p style={{ fontSize: 12.5, lineHeight: 1.5, margin: "14px 0 0", textAlign: "center", color: muted }}>
        <strong>{GUARANTEE_1M_TEXT.title}</strong> {GUARANTEE_1M_TEXT.hook}{" "}
        <Link href={GUARANTEE_1M_TEXT.link} style={{ color: muted }}>
          {GUARANTEE_1M_TEXT.mention}
        </Link>
      </p>
      <p style={{ fontSize: 12.5, lineHeight: 1.5, margin: "14px 0 0", textAlign: "center", color: muted }}>
        Paiement sécurisé par Stripe.{account ? ` Pour le compte ${account}.` : ""}
      </p>
      <p style={{ fontSize: 12.5, margin: "8px 0 0", textAlign: "center" }}>
        <Link href="/login?next=/premium" style={{ color: muted }}>
          Pas ton compte ? Connecte-toi
        </Link>
      </p>
    </Shell>
  );
}
