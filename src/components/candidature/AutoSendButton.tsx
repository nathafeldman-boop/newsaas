"use client";

import { useApplyOnLike, type AutoApplySetup } from "@/components/swipe/ApplyOnLike";
import type { ApplyTarget } from "@/components/swipe/AutoApply";

// Formule Auto : envoi direct depuis la page de candidature, surtout pour une
// offre ajoutée par lien (elle ne passe jamais par le deck).
export function AutoSendButton({ offer, to, setup, userId }: { offer: ApplyTarget; to: string; setup: AutoApplySetup; userId: string }) {
  const { applyOnLike, ui } = useApplyOnLike(setup, userId);
  return (
    <div className="mt-5">
      <button type="button" className="btn btn-primary btn-block" onClick={() => applyOnLike(offer)} style={{ height: 54, borderRadius: 999, fontWeight: 800, fontSize: 16 }}>
        Envoyer ma candidature maintenant
      </button>
      <p style={{ margin: "8px 0 0", fontSize: 12.5, textAlign: "center", overflowWrap: "anywhere", color: "color-mix(in srgb, var(--color-text) 62%, transparent)" }}>
        Ton CV et ta lettre partent à {to}.
      </p>
      {ui}
    </div>
  );
}
