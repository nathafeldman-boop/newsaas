import { newYearCopy } from "@/lib/premium/newYearCopy";
import type { ContractType } from "@/types/database";
import Link from "next/link";
import type { ReactNode } from "react";
import { PaywallFaq, PaywallFounder, PaywallReviews, PaywallTrust } from "@/components/premium/PaywallBlocks";
import { UrgencyCard } from "@/components/premium/WelcomeCountdown";
import { ParentPayLink } from "@/components/premium/ParentPayLink";
import { GUARANTEE_1M, GUARANTEE_1M_TEXT } from "@/lib/premium/guaranteeTerms";
import type { PainCopy } from "@/lib/premium/painCopy";
import type { PaywallPreviewData } from "@/lib/premium/paywallPreview";
import type { PriceSheet } from "@/lib/pricing/plans";
import type { PublicTestimonial } from "@/lib/reviews/publicStats";

// Page des prix simplifiée (22/12, Nathan : « commence par la page des
// prix »). Avant : jusqu'à 3 écrans à passer (confiance, moment, chrono) puis
// deux bandeaux avant de voir un prix ; 7,5 % des gens ouvraient le paiement.
// Maintenant, sur un seul écran : les vraies offres de la personne, les
// formules et le bouton. Tout le reste (avis, urgence, questions) est dessous.

const muted = "color-mix(in srgb, var(--color-text) 62%, transparent)";

// Une ligne, coupée par « … ». Pas de white-space: nowrap : il élargissait la page sur téléphone.
const oneLine = { display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden", wordBreak: "break-word" } as const;

/** « Plus de 200 offres près de Lyon », ou null s'il y en a trop peu pour en parler. */
export function offersHeadline(preview: PaywallPreviewData | null): string | null {
  if (!preview || preview.count < 3) return null;
  const n = preview.count.toLocaleString("fr-FR");
  return `${preview.capped ? `Plus de ${n}` : n} offres pour toi${preview.where ? ` ${preview.where}` : ""}`;
}

export function PaywallSimple({
  lookingFor,
  preview,
  notice,
  welcomeEndsAt,
  welcomeActive,
  flash,
  christmas,
  calm,
  prices,
  members,
  reviews,
  pain,
  pricing,
  trust,
  parentLink,
  student,
}: {
  lookingFor: ContractType[] | null;
  preview: PaywallPreviewData | null;
  /** Pourquoi la personne arrive ici (« Candidater est réservé… »), ou null. */
  notice: string | null;
  welcomeEndsAt: number | null;
  welcomeActive: boolean;
  flash: boolean;
  christmas: boolean;
  /** Moins de 15 ans : pas de pression à l'achat. */
  calm: boolean;
  prices: PriceSheet;
  /** Vrai nombre d'inscrits (getTrustCount). */
  members: number;
  reviews: PublicTestimonial[];
  pain: PainCopy;
  pricing: ReactNode;
  /** Test A/B « confiance » (lib/ab/trust.ts). */
  trust: boolean;
  /** Lien de paiement signé à envoyer à un parent, ou null. */
  parentLink: string | null;
  /** Collégien, lycéen ou mineur : le lien au parent passe avant les formules. */
  student: boolean;
}) {
  const title = offersHeadline(preview);
  const copy = newYearCopy(lookingFor, title);
  return (
    <div className="flex-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--color-accent)" }} />
          <span style={{ fontFamily: "var(--font-heading)", fontSize: 17, fontWeight: 800, letterSpacing: "-0.02em" }}>Stageio</span>
          <span className="tag tag-accent" style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.03em", padding: "3px 9px" }}>
            PREMIUM
          </span>
        </div>
        <Link
          href="/swipe"
          aria-label="Fermer et continuer à parcourir gratuitement"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--color-surface)",
            color: "color-mix(in srgb, var(--color-text) 70%, transparent)",
            flexShrink: 0,
          }}
        >
          <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </Link>
      </div>

      <UrgencyCard endsAt={welcomeEndsAt} initialActive={welcomeActive} flash={flash} christmas={christmas} calm={calm} prices={prices} />

      {notice && <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, lineHeight: 1.4, color: "var(--color-accent-700)" }}>{notice}</p>}

      <h1 style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.18, letterSpacing: "-0.01em", margin: `${notice ? 6 : 14}px 0 0` }}>{copy.title}</h1>
      <p style={{ fontSize: 14, lineHeight: 1.45, margin: "6px 0 0", fontWeight: 600 }}>{copy.text}</p>

      {title && preview && (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0, borderRadius: 16, border: "1px solid var(--color-divider)", background: "var(--color-surface)", overflow: "hidden" }}>
          {preview.offers.slice(0, 2).map((o, i) => (
            <li key={o.id} style={{ padding: "9px 14px", borderTop: i > 0 ? "1px solid var(--color-divider)" : undefined }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.3, ...oneLine }}>{o.title}</div>
              <div style={{ fontSize: 12, lineHeight: 1.35, color: muted, ...oneLine }}>
                {[o.contract, o.company, o.place].filter(Boolean).join(" · ")}
              </div>
            </li>
          ))}
        </ul>
      )}

      {reviews[0] && (
        <p style={{ margin: "12px 0 0", fontSize: 13.5, lineHeight: 1.45 }}>
          <span aria-label="5 étoiles sur 5" style={{ color: "var(--color-accent-700)", letterSpacing: 1 }}>★★★★★</span> « {reviews[0].quote} » <strong>{reviews[0].author}</strong>
        </p>
      )}

      {parentLink && student && <ParentPayLink url={parentLink} prominent />}

      <div style={{ margin: "16px 0 0", padding: "14px 16px", borderRadius: 16, background: "linear-gradient(135deg, #0f5132, #0b7a43)", color: "#fff" }}>
        <p style={{ margin: 0, fontSize: 16.5, fontWeight: 800, lineHeight: 1.3 }}>{copy.pushTitle}</p>
        <p style={{ margin: "6px 0 0", fontSize: 13.5, lineHeight: 1.5 }}>{copy.pushText}</p>
      </div>

      {/* Garantie de nouveau au-dessus des prix (25/12) : elle y était jusqu'au 9/12. Conditions écrites à côté. */}
      <div role="note" style={{ margin: "16px 0 0", padding: "12px 14px", borderRadius: 16, background: "var(--color-accent-100, #e6f6ee)", border: "1px solid var(--color-accent)" }}>
        <p style={{ margin: 0, fontSize: 15.5, fontWeight: 800, lineHeight: 1.3 }}>{GUARANTEE_1M_TEXT.title}</p>
        <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.45 }}>
          Conditions : {GUARANTEE_1M.applications} candidatures envoyées avec Stageio et {GUARANTEE_1M.streakDays} jours de connexion de suite pendant ce mois.{" "}
          <Link href={GUARANTEE_1M_TEXT.link} style={{ color: "var(--color-accent-700)", textDecoration: "underline" }}>
            Tout le détail
          </Link>
        </p>
      </div>

      <h2 id="formules" style={{ fontSize: 18, margin: "18px 0 0", scrollMarginTop: 16 }}>
        Choisis ta formule
      </h2>
      {/* L'abonnement garde le prix payé à chaque renouvellement (prix Stripe fixe). */}
      <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: muted }}>Tu gardes ce prix à chaque renouvellement.</p>
      {pricing}
      {parentLink && !student && <ParentPayLink url={parentLink} prominent={false} />}

      {!trust && <PaywallTrust members={members} />}

      <PaywallReviews reviews={reviews} />

      {trust && <PaywallFounder members={members} />}

      <div role="note" style={{ marginTop: 26, background: "#fdeee6", border: "1px solid #f6c9b0", borderRadius: 14, padding: "11px 13px" }}>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, fontWeight: 700 }}>{pain.deadline}</p>
        <p style={{ margin: "5px 0 0", fontSize: 13, lineHeight: 1.45, color: "#8a3410" }}>{pain.pain}</p>
      </div>

      <PaywallFaq />
      <a href="#formules" className="btn btn-primary btn-block" style={{ marginTop: 22 }}>
        Je tiens ma résolution
      </a>
    </div>
  );
}
