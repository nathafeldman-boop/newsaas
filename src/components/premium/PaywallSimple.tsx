import Link from "next/link";
import type { ReactNode } from "react";
import { PaywallFaq, PaywallReviews } from "@/components/premium/PaywallBlocks";
import { WelcomePriceLine } from "@/components/premium/WelcomeCountdown";
import type { PainCopy } from "@/lib/premium/painCopy";
import type { PaywallPreviewData } from "@/lib/premium/paywallPreview";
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
  fallbackHeadline,
  preview,
  notice,
  welcomeEndsAt,
  welcomeActive,
  flash,
  reviews,
  reviewStats,
  pain,
  pricing,
}: {
  fallbackHeadline: string;
  preview: PaywallPreviewData | null;
  /** Pourquoi la personne arrive ici (« Candidater est réservé… »), ou null. */
  notice: string | null;
  welcomeEndsAt: number | null;
  welcomeActive: boolean;
  flash: boolean;
  reviews: PublicTestimonial[];
  reviewStats: { average: number | null; count: number };
  pain: PainCopy;
  pricing: ReactNode;
}) {
  const title = offersHeadline(preview);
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

      {notice && <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, lineHeight: 1.4, color: "var(--color-accent-700)" }}>{notice}</p>}

      <h1 style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.18, letterSpacing: "-0.01em", margin: `${notice ? 6 : 14}px 0 0` }}>{title ?? fallbackHeadline}</h1>
      <p style={{ fontSize: 14, lineHeight: 1.45, margin: "6px 0 0", color: muted }}>
        Avec Premium, tu likes et tu postules sans limite, avec une lettre de motivation prête pour chaque offre.
      </p>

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

      <h2 id="formules" style={{ fontSize: 18, margin: "18px 0 0", scrollMarginTop: 16 }}>
        Choisis ta formule
      </h2>
      <WelcomePriceLine endsAt={welcomeEndsAt} initialActive={welcomeActive} flash={flash} />
      {pricing}

      <PaywallReviews reviews={reviews} average={reviewStats.average} count={reviewStats.count} />

      <div role="note" style={{ marginTop: 26, background: "#fdeee6", border: "1px solid #f6c9b0", borderRadius: 14, padding: "11px 13px" }}>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, fontWeight: 700 }}>{pain.deadline}</p>
        <p style={{ margin: "5px 0 0", fontSize: 13, lineHeight: 1.45, color: "#8a3410" }}>{pain.pain}</p>
      </div>

      <PaywallFaq />
      <a href="#formules" className="btn btn-primary btn-block" style={{ marginTop: 22 }}>
        Choisir ma formule
      </a>
    </div>
  );
}
