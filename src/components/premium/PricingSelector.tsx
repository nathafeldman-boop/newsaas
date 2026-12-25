"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { createCheckoutSessionAction, createEmbeddedCheckoutAction } from "@/app/(app)/premium/actions";
import { PayFacts } from "@/components/premium/PaywallBlocks";
import { AccessCodeForm } from "@/components/premium/AccessCodeForm";
import { AutoComparison, AutoHelpButton } from "@/components/premium/AutoExplainer";
import { useWelcomeCountdown } from "@/components/premium/WelcomeCountdown";
import { ChristmasReminder } from "@/components/premium/ChristmasBanner";

// Fenêtre de paiement intégrée (test A/B du 10/12) : chargée seulement au clic.
const ExitOfferModal = dynamic(() => import("@/components/premium/ExitOfferModal").then((m) => m.ExitOfferModal), { ssr: false });
const EmbeddedCheckoutModal = dynamic(() => import("@/components/premium/EmbeddedCheckoutModal").then((m) => m.EmbeddedCheckoutModal), { ssr: false });
import { GUARANTEE_1M_TEXT } from "@/lib/premium/guaranteeTerms";
import { AUTO_DAILY_LIMIT, euroAmount, priceIncreasePct, priceSheet, type LifetimeOffer, type PriceSheet } from "@/lib/pricing/plans";

type Plan = "monthly" | "lifetime";
type ClassicPlan = "monthly" | "quarterly" | "lifetime";

// Bouton de paiement (28/10) : la page Stripe met une ou deux secondes à
// s'ouvrir après le clic ; sans retour visible, on reclique ou on part.
// Pendant l'envoi : « Ouverture du paiement sécurisé… », bouton bloqué.
// Sous chaque bouton de paiement (26/11, puis 9/12 : plus de garantie de
// remboursement) : accepter les CGV et renoncer expressément au délai de
// rétractation, l'accès étant immédiat (art. L221-28 13° du Code de la
// consommation). Rappelé aussi sur la page Stripe et dans l'e-mail de
// confirmation (support durable, art. L221-13).
function CheckoutLegal({ lifetime }: { lifetime: boolean }) {
  return (
    <p
      style={{
        fontSize: 10.5,
        textAlign: "center",
        lineHeight: 1.45,
        margin: "12px 0 0",
        color: "color-mix(in srgb, var(--color-text) 55%, transparent)",
      }}
    >
      En payant, tu acceptes les{" "}
      <Link href="/legal/cgv" style={{ color: "var(--color-accent-700)", textDecoration: "underline" }}>
        conditions générales de vente
      </Link>{" "}
      et tu demandes l&apos;accès immédiat à ton abonnement : tu renonces expressément à ton droit de rétractation de 14 jours.
      Après le paiement, le seul remboursement prévu est la garantie 1 mois (sous conditions).
      {lifetime ? "" : " Tu peux résilier à tout moment pour arrêter les prochains prélèvements."}
    </p>
  );
}

function CheckoutButton({ label, onClick, loading = false }: { label: string; onClick?: () => void; loading?: boolean }) {
  const { pending: formPending } = useFormStatus();
  const pending = formPending || loading;
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={pending}
      aria-busy={pending}
      className="btn btn-block"
      style={{
        height: 52,
        border: "none",
        borderRadius: 999,
        background: "linear-gradient(135deg, var(--color-accent), var(--color-accent-700))",
        color: "var(--color-bg)",
        fontSize: 15.5,
        fontWeight: 700,
        letterSpacing: "-0.01em",
        boxShadow: "0 10px 22px color-mix(in srgb, var(--color-accent) 35%, transparent)",
        opacity: pending ? 0.85 : 1,
        cursor: pending ? "wait" : "pointer",
      }}
    >
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <span aria-hidden className="fx-spin" style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid currentColor", borderTopColor: "transparent", display: "inline-block", animationDuration: "0.8s" }} />
          Ouverture du paiement sécurisé…
        </span>
      ) : (
        label
      )}
    </button>
  );
}


// Comparaison en une ligne sous le prix d'une formule.
function PlanCompare({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: "8px 0 0 32px", fontSize: 12.5, fontWeight: 600, lineHeight: 1.35, color: "var(--color-accent-700)" }}>
      {children}
    </p>
  );
}

function PlanRow({
  selected,
  onSelect,
  label,
  sublabel,
  price,
  priceSuffix,
  afterPrice,
  strikePrice,
  badge,
  help,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  sublabel: string;
  price: string;
  priceSuffix?: string;
  // Prix de bienvenue en cours : le prix qui s'appliquera ensuite, en petit
  // (jamais barré ni en « −X % », voir lib/pricing/plans.ts).
  afterPrice?: string;
  // Promo : ancien prix barré (le plus bas des 30 derniers jours, voir
  // LIFETIME_PROMO dans lib/pricing/plans.ts).
  strikePrice?: string;
  badge?: string;
  // « ? » en haut à droite de l'encadré (Stageio Auto : vidéo + FAQ).
  help?: ReactNode;
  // Sous la ligne, dans le même encadré (Stageio Auto : ce qu'elle ajoute).
  children?: ReactNode;
}) {
  return (
    <label
      style={{
        position: "relative",
        display: "block",
        cursor: "pointer",
        padding: "14px 16px",
        borderRadius: 16,
        border: selected ? "2px solid var(--color-accent)" : "1.5px solid var(--color-divider)",
        background: "var(--color-surface)",
      }}
    >
      <input
        type="radio"
        name="plan-choice"
        checked={selected}
        onChange={onSelect}
        style={{ position: "absolute", opacity: 0, width: 0, height: 0 }}
      />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              flexShrink: 0,
              border: selected ? "6px solid var(--color-accent)" : "1.5px solid var(--color-divider)",
              background: "var(--color-bg)",
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div className="flex flex-wrap items-center gap-2" style={{ fontSize: 14.5, fontWeight: 700 }}>
              {label}
              {badge && (
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: "var(--color-accent)",
                    color: "var(--color-bg)",
                  }}
                >
                  {badge}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, marginTop: 1, color: "color-mix(in srgb, var(--color-text) 55%, transparent)" }}>
              {sublabel}
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {strikePrice && (
            <s
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                marginRight: 6,
                color: "color-mix(in srgb, var(--color-text) 50%, transparent)",
              }}
            >
              {strikePrice}
            </s>
          )}
          <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.01em" }}>{price}</span>
          {priceSuffix && (
            <span style={{ fontSize: 12.5, fontWeight: 500, color: "color-mix(in srgb, var(--color-text) 55%, transparent)" }}>
              {" "}
              {priceSuffix}
            </span>
          )}
          {afterPrice && (
            <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 2, color: "var(--color-accent-700)", whiteSpace: "nowrap" }}>
              {afterPrice} après le chrono
            </div>
          )}
        </div>
      </div>
      {children}
      {help && <span style={{ position: "absolute", top: -13, right: 12 }}>{help}</span>}
    </label>
  );
}

// Avec Stageio Auto (24/10, demande de Nathan) : en haut, « Mensuel » /
// « À vie » ; en dessous, Premium puis Stageio Auto de la durée choisie, et
// un seul bouton qui soumet l'offre cochée, son prix écrit dessus.
type Offer = "premium" | "auto";

const CHECKOUT_PLAN: Record<Plan, Record<Offer, string>> = {
  monthly: { premium: "monthly", auto: "auto_monthly" },
  lifetime: { premium: "lifetime", auto: "auto_lifetime" },
};

function OfferTabs({
  userId,
  benefits,
  lifetimeAvailable,
  autoAvailable = false,
  initialOffer = "premium",
  errorMessage,
  welcomeEndsAt = null,
  welcomeActive = false,
  lifetimeOffer = null,
  prices = priceSheet(),
  initialPlan = "monthly",
}: {
  // Onglet ouvert à l'arrivée (test du paywall du 8/11, voir lib/premium/paywallTest.ts).
  initialPlan?: Plan;
  userId?: string;
  // Avantages Premium, affichés sous les prix (Nathan, 28/10).
  benefits?: ReactNode;
  lifetimeAvailable: boolean;
  // Stageio Auto proposée seulement si elle peut servir (isAutoOfferAvailable).
  autoAvailable?: boolean;
  // Arrivée depuis « Découvrir Stageio Auto » (?offre=auto) : Auto cochée.
  initialOffer?: Offer;
  errorMessage: string | null;
  // Prix de bienvenue (voir lib/pricing/plans.ts) : fin fixée côté serveur.
  welcomeEndsAt?: number | null;
  welcomeActive?: boolean;
  // Prix spécial de l'accès à vie (offre 48 h du compte, ou promo) : lu côté serveur.
  lifetimeOffer?: LifetimeOffer | null;
  // Prix du compte (lus côté serveur : offre ouverte avant le test de prix du 29/10 à 7,99 €).
  prices?: PriceSheet;
}) {
  const { active: welcome, remaining } = useWelcomeCountdown(welcomeEndsAt, welcomeActive);
  const { active: offerPeriod } = useWelcomeCountdown(lifetimeOffer?.endsAt ?? null, lifetimeOffer !== null);
  const tier = welcome ? "welcome" : "regular";
  // 30 € tant que le chrono de bienvenue tourne (39,99 € barré pendant la promo du 23-25/10 seulement).
  const promo = offerPeriod && welcome ? lifetimeOffer : null;
  const flash = promo?.kind === "flash";
  const lifetimePrice = promo ? promo.price : prices.lifetime[tier];
  const monthlyPrice = prices.monthly[tier];
  // Stageio Auto : prix de bienvenue pendant le même chrono (test de prix du 29/10).
  const autoMonthly = prices.auto.monthly[tier];
  // Offre de l'email du 5/11 : l'Auto à vie à 63,23 €.
  const autoLifetime = promo?.autoPrice ?? prices.auto.lifetime[tier];
  // Mensuel affiché d'abord (Nathan, 24/10) ; « À vie » s'il n'y a que ça.
  const hasLifetime = lifetimeAvailable || autoAvailable;
  const [plan, setPlan] = useState<Plan>(hasLifetime ? initialPlan : "monthly");
  const [offer, setOffer] = useState<Offer>(autoAvailable ? initialOffer : "premium");
  // Premium à vie absent (prix Stripe non configuré) : seule Auto reste.
  const chosen: Offer = plan === "lifetime" && !lifetimeAvailable ? "auto" : !autoAvailable ? "premium" : offer;
  const auto = chosen === "auto";

  const autoHelp = (
    <AutoHelpButton
      userId={userId}
      source="paywall"
      ctaLabel={plan === "lifetime" ? `Choisir Stageio Auto à vie · ${autoLifetime}` : `Choisir Stageio Auto · ${autoMonthly}/mois`}
      tier={tier}
      lifetimePrice={promo?.autoPrice ?? undefined}
      onChoose={() => setOffer("auto")}
    />
  );

  const [openedAt] = useState(() => Date.now());
  const ctaLabel = auto
    ? plan === "lifetime"
      ? `Stageio Auto à vie · ${autoLifetime}`
      : `Activer Stageio Auto · ${autoMonthly}/mois`
    : plan === "lifetime"
      ? `Débloquer à vie · ${lifetimePrice}`
      : `Débloquer Premium · ${monthlyPrice}/mois`;

  return (
    <div id="auto" className="animate-in" style={{ marginTop: 18, scrollMarginTop: 80 }}>
      {hasLifetime && (
        <div
          role="tablist"
          aria-label="Durée"
          className="grid grid-cols-2"
          style={{ padding: 4, borderRadius: 999, background: "var(--color-surface)", border: "1.5px solid var(--color-divider)", marginBottom: 12 }}
        >
          {(["monthly", "lifetime"] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={plan === p}
              onClick={() => setPlan(p)}
              style={{
                height: 38,
                borderRadius: 999,
                border: "none",
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 700,
                background: plan === p ? "var(--color-accent)" : "transparent",
                color: plan === p ? "var(--color-bg)" : "var(--color-text)",
                transition: "background-color 0.15s ease, color 0.15s ease",
              }}
            >
              {p === "monthly" ? "Mensuel" : "À vie"}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {plan === "monthly" ? (
          <>
            <PlanRow
              selected={!auto}
              onSelect={() => setOffer("premium")}
              label="Premium"
              sublabel="Résiliable à tout moment"
              price={monthlyPrice}
              afterPrice={welcome ? `${prices.monthly.regular}/mois` : undefined}
              priceSuffix="/mois"
            />
            {autoAvailable && (
              <PlanRow
                selected={auto}
                onSelect={() => setOffer("auto")}
                label="Stageio Auto"
                sublabel="Ta candidature part à chaque like"
                price={autoMonthly}
                afterPrice={welcome ? `${prices.auto.monthly.regular}/mois` : undefined}
                priceSuffix="/mois"
                badge="Nouveau"
                help={autoHelp}
              >
                <AutoComparison compact />
              </PlanRow>
            )}
          </>
        ) : (
          <>
            {lifetimeAvailable && (
              <PlanRow
                selected={!auto}
                onSelect={() => setOffer("premium")}
                label="Premium à vie"
                sublabel="Paiement unique"
                price={lifetimePrice}
                strikePrice={promo?.strike ?? undefined}
                afterPrice={welcome ? prices.lifetime.regular : undefined}
                badge={promo ? promo.badge : `Le prix de ${Math.round(euroAmount(lifetimePrice) / euroAmount(prices.monthly.welcome))} mois`}
              />
            )}
            {autoAvailable && (
              <PlanRow
                selected={auto}
                onSelect={() => setOffer("auto")}
                label="Stageio Auto à vie"
                sublabel="Paiement unique · candidature à chaque like"
                price={autoLifetime}
                afterPrice={welcome ? prices.auto.lifetime.regular : undefined}
                badge="Nouveau"
                help={autoHelp}
              >
                <AutoComparison compact />
              </PlanRow>
            )}
          </>
        )}
      </div>

      {benefits}

      {auto && (
        <p style={{ fontSize: 12, lineHeight: 1.5, margin: "10px 2px 0", color: "color-mix(in srgb, var(--color-text) 62%, transparent)" }}>
          Envoi automatique quand le recruteur a laissé une adresse ou passe par La bonne alternance ; sinon, le like reste un favori. Au-delà
          de {AUTO_DAILY_LIMIT} par jour, les likes redeviennent des favoris jusqu&apos;au lendemain.
        </p>
      )}

      {errorMessage && (
        <p
          style={{
            fontSize: 12,
            marginTop: 12,
            background: "var(--color-surface)",
            border: "1px solid var(--color-divider)",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {errorMessage}
        </p>
      )}

      {welcome && (
        <p style={{ margin: "14px 0 0", fontSize: 14, fontWeight: 700, textAlign: "center", color: "var(--color-accent-700)" }}>
          {flash ? "Ton offre de l'email encore" : "Prix de bienvenue encore"}{" "}
          <span style={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{remaining ?? "––:––"}</span>
          <br />
          <span style={{ fontSize: 12.5, fontWeight: 600 }}>
            ensuite{" "}
            {auto
              ? plan === "lifetime"
                ? `${prices.auto.lifetime.regular} (+${priceIncreasePct(autoLifetime, prices.auto.lifetime.regular)} %)`
                : `${prices.auto.monthly.regular}/mois (+${priceIncreasePct(autoMonthly, prices.auto.monthly.regular)} %)`
              : plan === "lifetime"
                ? `${prices.lifetime.regular} (+${priceIncreasePct(lifetimePrice, prices.lifetime.regular)} %)`
                : `${prices.monthly.regular}/mois (+${priceIncreasePct(monthlyPrice, prices.monthly.regular)} %)`}
          </span>
        </p>
      )}

      <ChristmasReminder now={openedAt} />
      <form action={createCheckoutSessionAction} style={{ marginTop: 14 }}>
        <input type="hidden" name="plan" value={CHECKOUT_PLAN[plan][chosen]} />
        <CheckoutButton label={ctaLabel} />
      </form>


      <div
        className="flex flex-wrap items-center justify-center gap-2"
        style={{ marginTop: 10, fontSize: 11.5, color: "color-mix(in srgb, var(--color-text) 55%, transparent)" }}
      >
        <span>Paiement sécurisé</span>
        <span style={{ opacity: 0.5 }}>·</span>
        <span>{plan === "lifetime" ? "Paiement unique" : "Résiliable à tout moment"}</span>
        <span style={{ opacity: 0.5 }}>·</span>
        <AccessCodeForm />
      </div>
      <CheckoutLegal lifetime={plan === "lifetime"} />

      <p
        style={{
          fontSize: 10.5,
          textAlign: "center",
          lineHeight: 1.4,
          margin: "12px 0 0",
          color: "color-mix(in srgb, var(--color-text) 50%, transparent)",
        }}
      >
        En continuant, tu acceptes les{" "}
        <Link href="/legal/cgv" style={{ color: "var(--color-accent-700)", textDecoration: "underline" }}>
          CGV
        </Link>
        .
      </p>
    </div>
  );
}

// Sélecteur unique (radio Mensuel / Accès à vie) + un seul bouton "Débloquer
// Premium" qui soumet le plan choisi -- remplace les deux cartes avec chacune
// leur propre bouton (une par plan) : design fourni par Nathan (maquette
// "Paywall Stageio — 1b", 26/09). Nécessite un état côté client pour savoir
// quel plan est sélectionné au moment de soumettre, d'où ce composant "use
// client" plutôt qu'un simple form server-only comme le reste de la page.
function ClassicPricing({
  embeddedCheckout = false,
  benefits,
  lifetimeAvailable,
  errorMessage,
  welcomeEndsAt = null,
  welcomeActive = false,
  lifetimeOffer = null,
  prices = priceSheet(),
  exitOffer = false,
  exitOfferAtStart = false,
  trust = false,
}: {
  // Test A/B du 10/12 (lib/ab/checkout.ts) : paiement dans une fenêtre de l'appli.
  embeddedCheckout?: boolean;
  // Offre de sortie (12/12, lib/ab/exitOffer.ts) : groupe du compte, et
  // affichage dès l'arrivée (retour de Stripe sans payer).
  exitOffer?: boolean;
  exitOfferAtStart?: boolean;
  /** Test A/B « confiance » (lib/ab/trust.ts). */
  trust?: boolean;
  benefits?: ReactNode;
  lifetimeAvailable: boolean;
  errorMessage: string | null;
  // Prix de bienvenue (voir lib/pricing/plans.ts) : fin fixée côté serveur.
  welcomeEndsAt?: number | null;
  welcomeActive?: boolean;
  // Prix spécial de l'accès à vie (offre de l'email du compte) : lu côté serveur.
  lifetimeOffer?: LifetimeOffer | null;
  prices?: PriceSheet;
}) {
  const { active: welcome } = useWelcomeCountdown(welcomeEndsAt, welcomeActive);
  const { active: offerPeriod } = useWelcomeCountdown(lifetimeOffer?.endsAt ?? null, lifetimeOffer !== null);
  const tier = welcome ? "welcome" : "regular";
  const promo = offerPeriod && welcome ? lifetimeOffer : null;
  const lifetimePrice = promo ? promo.price : prices.lifetime[tier];
  const monthlyPrice = prices.monthly[tier];
  const quarterlyPrice = prices.quarterly[tier];
  // Prix par mois du trimestriel, arrondi au centime supérieur (jamais moins que le vrai prix).
  const quarterlyPerMonth = `${(Math.ceil((euroAmount(quarterlyPrice) / 3) * 100) / 100).toFixed(2).replace(".", ",")} €`;
  // Prix par jour (comme TrendSaaS), arrondi au centime supérieur : 30 jours pour 1 mois, 90 pour 3 mois.
  const perDay = (price: string, days: number) => `${(Math.ceil((euroAmount(price) / days) * 100) / 100).toFixed(2).replace(".", ",")} €`;
  // 1 mois coché d'office depuis le 22/12. Du 26/11 au 22/12, le 3 mois était
  // coché : 38 personnes ont quand même ouvert le paiement du 1 mois (12 ont
  // payé), contre 20 pour le 3 mois (2 ont payé). « Le plus choisi » dit donc
  // vrai. Le prix de la formule choisie est écrit sur le bouton.
  const [plan, setPlan] = useState<ClassicPlan>("monthly");
  // « Un mois offert » seulement tant que 3 mois coûtent moins que 2 mois au mensuel.
  const quarterFreeMonth = euroAmount(quarterlyPrice) < 2 * euroAmount(monthlyPrice);
  // Fenêtre de paiement : la clé de session Stripe, ou null (fenêtre fermée).
  const [checkoutSecret, setCheckoutSecret] = useState<string | null>(null);
  const [checkoutLifetime, setCheckoutLifetime] = useState(false);
  const [opening, setOpening] = useState(false);
  const [showExit, setShowExit] = useState(exitOffer && exitOfferAtStart);
  async function openEmbeddedCheckout(chosen: string = plan) {
    if (opening) return;
    setOpening(true);
    try {
      const res = await createEmbeddedCheckoutAction(chosen);
      if ("clientSecret" in res) {
        setCheckoutLifetime(chosen === "lifetime");
        setCheckoutSecret(res.clientSecret);
        setOpening(false);
      } else {
        window.location.assign(res.redirectTo);
      }
    } catch {
      // Échec réseau : la page Stripe habituelle, pour ne jamais bloquer un paiement.
      setOpening(false);
      (document.getElementById("checkout-form") as HTMLFormElement | null)?.requestSubmit();
    }
  }
  const label =
    plan === "lifetime"
      ? `Débloquer à vie · ${lifetimePrice}`
      : plan === "quarterly"
        ? `Débloquer 3 mois · ${quarterlyPrice}`
        : `Débloquer 1 mois · ${monthlyPrice}`;

  return (
    <div className="animate-in" style={{ marginTop: 14 }}>
      <div className="flex flex-col gap-2.5">
        <PlanRow
          selected={plan === "monthly"}
          onSelect={() => setPlan("monthly")}
          label="1 mois"
          sublabel={`Soit ${perDay(monthlyPrice, 30)} par jour, sans engagement`}
          price={monthlyPrice}
          priceSuffix="/mois"
          afterPrice={welcome ? prices.monthly.regular : undefined}
          badge="Le plus choisi"
        />
        <PlanRow
          selected={plan === "quarterly"}
          onSelect={() => setPlan("quarterly")}
          label="3 mois"
          sublabel={`Soit ${quarterlyPerMonth} par mois, renouvelé tous les 3 mois`}
          price={quarterlyPrice}
          priceSuffix="/3 mois"
          afterPrice={welcome ? prices.quarterly.regular : undefined}
        >
          {quarterFreeMonth && <PlanCompare>Un mois offert : 3 mois pour moins que le prix de 2.</PlanCompare>}
        </PlanRow>
        {lifetimeAvailable && (
          <PlanRow
            selected={plan === "lifetime"}
            onSelect={() => setPlan("lifetime")}
            label="À vie"
            sublabel="Paiement unique, jamais de renouvellement"
            price={lifetimePrice}
            strikePrice={promo?.strike ?? undefined}
            afterPrice={welcome ? prices.lifetime.regular : undefined}
            badge={promo ? promo.badge : undefined}
          />
        )}
      </div>

      {errorMessage && (
        <p
          style={{
            fontSize: 12,
            marginTop: 12,
            background: "var(--color-surface)",
            border: "1px solid var(--color-divider)",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {errorMessage}
        </p>
      )}

      {/* Collé en bas de l'écran tant qu'on choisit sa formule (22/12) : le bouton reste toujours visible. */}
      <form id="checkout-form" action={createCheckoutSessionAction} style={{ marginTop: 14, position: "sticky", bottom: 12, zIndex: 5 }}>
        <input type="hidden" name="plan" value={plan} />
        <CheckoutButton label={label} onClick={embeddedCheckout ? () => void openEmbeddedCheckout() : undefined} loading={opening} />
      </form>
      {checkoutSecret && (
        // Fermée : comme un retour de Stripe sans payer, les boutons redeviennent normaux.
        <EmbeddedCheckoutModal
          key={checkoutSecret}
          clientSecret={checkoutSecret}
          lifetime={checkoutLifetime}
          onClose={() => {
            setCheckoutSecret(null);
            if (exitOffer) setShowExit(true);
          }}
        />
      )}
      {showExit && (
        <ExitOfferModal
          onClose={() => setShowExit(false)}
          onChoose={
            embeddedCheckout
              ? () => {
                  setShowExit(false);
                  void openEmbeddedCheckout("weekly_exit");
                }
              : undefined
          }
        />
      )}

      {trust && <PayFacts plan={plan} price={plan === "lifetime" ? lifetimePrice : plan === "quarterly" ? quarterlyPrice : monthlyPrice} />}
      <div
        className="flex flex-wrap items-center justify-center gap-2"
        style={{ marginTop: 10, fontSize: 11.5, color: "color-mix(in srgb, var(--color-text) 55%, transparent)" }}
      >
        {!trust && (
          <>
            <span>Paiement sécurisé par Stripe</span>
            <span style={{ opacity: 0.5 }}>·</span>
            <span>{plan === "lifetime" ? "Paiement unique" : "Résiliable à tout moment"}</span>
            <span style={{ opacity: 0.5 }}>·</span>
          </>
        )}
        <AccessCodeForm />
      </div>

      {/* Garantie 1 mois (11/12) : rappelée sous le bouton, conditions dans les CGV. */}
      <p style={{ margin: "12px 0 0", padding: "10px 12px", borderRadius: 14, background: "var(--color-accent-100, #e6f6ee)", fontSize: 13, lineHeight: 1.45, textAlign: "center" }}>
        <strong>{GUARANTEE_1M_TEXT.title}</strong> {GUARANTEE_1M_TEXT.hook}{" "}
        <Link href={GUARANTEE_1M_TEXT.link} style={{ color: "var(--color-accent-700)", textDecoration: "underline" }}>
          {GUARANTEE_1M_TEXT.mention}
        </Link>
        .
      </p>

      <CheckoutLegal lifetime={plan === "lifetime"} />

      {benefits}
    </div>
  );
}

type SelectorProps = {
  userId?: string;
  embeddedCheckout?: boolean;
  benefits?: ReactNode;
  lifetimeAvailable: boolean;
  // Stageio Auto proposée seulement si elle peut servir (isAutoOfferAvailable).
  autoAvailable?: boolean;
  // Arrivée depuis « Découvrir Stageio Auto » (?offre=auto) : Auto cochée.
  initialOffer?: "premium" | "auto";
  initialPlan?: Plan;
  errorMessage: string | null;
  welcomeEndsAt?: number | null;
  welcomeActive?: boolean;
  lifetimeOffer?: LifetimeOffer | null;
  prices?: PriceSheet;
  exitOffer?: boolean;
  exitOfferAtStart?: boolean;
  /** Test A/B « confiance » (lib/ab/trust.ts). */
  trust?: boolean;
};

// Paywall : onglets Mensuel / À vie avec Stageio Auto quand elle est en
// vente ; sinon le sélecteur d'avant, inchangé (Nathan, 25/10 : « s'il n'y
// a pas l'offre à 17,99 € et celle à 80 €, remets le paywall comme avant »).
export function PricingSelector({ autoAvailable = false, initialOffer, initialPlan, ...props }: SelectorProps) {
  return autoAvailable ? (
    <OfferTabs {...props} autoAvailable initialOffer={initialOffer} initialPlan={initialPlan} />
  ) : (
    <ClassicPricing {...props} />
  );
}
