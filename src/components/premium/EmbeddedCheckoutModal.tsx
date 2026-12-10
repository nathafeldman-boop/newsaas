"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";

// Paiement dans une fenêtre par-dessus la page des prix (10/12, test A/B,
// voir lib/ab/checkout.ts), au lieu de partir sur checkout.stripe.com.
// Stripe se charge une seule fois par onglet. Une fois payé, Stripe renvoie
// sur /premium/success?session_id=… (return_url), comme la page hébergée.

let stripePromise: Promise<Stripe | null> | null = null;
function getStripe(): Promise<Stripe | null> {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();
  if (!stripePromise) stripePromise = key ? loadStripe(key) : Promise.resolve(null);
  return stripePromise;
}

export function EmbeddedCheckoutModal({ clientSecret, lifetime, onClose }: { clientSecret: string; lifetime: boolean; onClose: () => void }) {
  // Rendue directement dans <body> (10/12, Nathan : « elle est baissée, avec du
  // blanc au-dessus ») : dans la page des prix, un bloc animé (transform)
  // servait de repère à position: fixed, et la fenêtre n'était plus calée sur l'écran.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  // Page de fond figée pendant le paiement ; Échap ferme la fenêtre.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paiement sécurisé Stageio"
      className="embedded-checkout-overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0, 0, 0, 0.55)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{`
        .embedded-checkout-window { width: 100%; height: 100vh; height: 100dvh; border-radius: 0; }
        @media (min-width: 640px) {
          .embedded-checkout-window { max-width: 480px; height: 100vh; height: 100dvh; border-radius: 0; }
        }
      `}</style>
      <div
        className="embedded-checkout-window"
        style={{
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: "#0a0a0a",
          color: "#ffffff",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", flexShrink: 0 }}>
          <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: "-0.01em" }}>Stageio</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le paiement"
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "none",
              background: "rgba(255, 255, 255, 0.1)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {/* Pas de garantie de remboursement depuis le 10/12 (voir CGV) : le bandeau
            dit ce qui est vrai pour chaque formule. */}
        <p style={{ margin: 0, padding: "9px 16px", background: "#0f9c56", color: "#ffffff", fontSize: 13, fontWeight: 700, lineHeight: 1.35, flexShrink: 0 }}>
          {lifetime ? "Accès immédiat, paiement unique : aucun abonnement, rien à résilier." : "Accès immédiat, sans engagement : tu résilies quand tu veux depuis ton compte."}
        </p>
        <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
          <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
