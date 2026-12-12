"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { EXIT_OFFER } from "@/lib/ab/exitOffer";
import { createCheckoutSessionAction, logExitOfferShownAction } from "@/app/(app)/premium/actions";

// Offre de sortie (12/12, test A/B lib/ab/exitOffer.ts) : montrée quand on
// revient de Stripe sans payer ou qu'on ferme la fenêtre de paiement.
// Prix, rythme et résiliation écrits en clair : aucune surprise.
export function ExitOfferModal({ onClose, onChoose }: { onClose: () => void; onChoose?: () => void }) {
  useEffect(() => {
    void logExitOfferShownAction();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-offer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
    >
      <div style={{ width: "100%", maxWidth: 400, background: "#fff", color: "#111", borderRadius: 20, padding: "24px 22px", boxShadow: "0 20px 60px rgba(0,0,0,0.35)" }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: "#0c7a44" }}>{EXIT_OFFER.name}</p>
        <h2 id="exit-offer-title" style={{ margin: "6px 0 8px", fontSize: 22, lineHeight: 1.2 }}>
          Pas prêt pour un mois ? Teste Premium une semaine.
        </h2>
        <p style={{ margin: "0 0 14px", fontSize: 14.5, color: "#444" }}>
          Likes et candidatures illimités, une lettre de motivation pour chaque offre.
        </p>
        <p style={{ margin: "0 0 4px", fontSize: 30, fontWeight: 800 }}>
          {EXIT_OFFER.price} <span style={{ fontSize: 15, fontWeight: 600, color: "#555" }}>/ semaine</span>
        </p>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: "#555" }}>Renouvelé chaque semaine, sans engagement : tu résilies en 2 clics depuis ton profil.</p>
        {onChoose ? (
          <button type="button" onClick={onChoose} style={btn}>
            Prendre l&apos;{EXIT_OFFER.name}
          </button>
        ) : (
          <form action={createCheckoutSessionAction}>
            <input type="hidden" name="plan" value="weekly_exit" />
            <button type="submit" style={btn}>
              Prendre l&apos;{EXIT_OFFER.name}
            </button>
          </form>
        )}
        <button type="button" onClick={onClose} style={{ marginTop: 10, width: "100%", background: "none", border: 0, color: "#666", fontSize: 14, cursor: "pointer", padding: 8 }}>
          Non merci
        </button>
      </div>
    </div>,
    document.body,
  );
}

const btn = { width: "100%", background: "#0c7a44", color: "#fff", border: 0, borderRadius: 14, padding: "14px 18px", fontSize: 16, fontWeight: 800, cursor: "pointer" } as const;
