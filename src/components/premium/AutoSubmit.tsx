"use client";

import { useEffect, useRef, useState } from "react";

const GUARD_MS = 15_000;

declare global {
  interface Window {
    stageioEarlyPay?: () => number;
  }
}

// Vrai une seule fois par lien et par onglet, jamais en revenant en arrière :
// le bouton Retour de Stripe montre l'offre au lieu de repartir.
function firstOpening(once: string): boolean {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (navigation?.type === "back_forward") return false;
  const key = `stageio-auto:${once}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    // Stockage refusé (navigation privée) : on ouvre quand même le paiement.
  }
  return true;
}

// Boutons des emails promo (auto=1) : /paiement ouvre Stripe toute seule. Fait
// par le navigateur, pas par le lien : les robots antispam qui ouvrent les
// liens des emails sans JavaScript ne créent pas de paiement.
export function AutoSubmit({ formId, once }: { formId: string; once: string }) {
  const [opening, setOpening] = useState(true);
  const sentAt = useRef(0);

  useEffect(() => {
    // Clic fait avant que la page soit prête (EARLY_GUARD) : le paiement s'ouvre déjà.
    sentAt.current = Math.max(sentAt.current, window.stageioEarlyPay?.() ?? 0);
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    // Un clic pendant l'ouverture automatique ouvrirait un 2e paiement (et une
    // 2e relance « Tu y étais presque », vu le 21/12) : un seul envoi à la fois.
    const guard = (event: Event) => {
      if (Date.now() - sentAt.current < GUARD_MS) {
        event.preventDefault();
        event.stopPropagation();
      } else sentAt.current = Date.now();
    };
    // Page gardée en mémoire par le navigateur, réaffichée au retour de Stripe.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      sentAt.current = 0;
      setOpening(false);
    };
    form.addEventListener("submit", guard, true);
    window.addEventListener("pageshow", onPageShow);
    let hide: ReturnType<typeof setTimeout> | undefined;
    const cleanup = () => {
      clearTimeout(hide);
      form.removeEventListener("submit", guard, true);
      window.removeEventListener("pageshow", onPageShow);
    };
    if (!firstOpening(once)) hide = setTimeout(() => setOpening(false), 0);
    else if (Date.now() - sentAt.current < GUARD_MS) return cleanup;
    else if (typeof form.requestSubmit === "function") form.requestSubmit();
    // Safari avant la version 16 : pas de requestSubmit.
    else form.querySelector<HTMLButtonElement>("button[type=submit]")?.click();
    return cleanup;
  }, [formId, once]);

  if (!opening) return null;
  return (
    <p role="status" style={{ fontSize: 14, margin: "0 0 14px", textAlign: "center", fontWeight: 600 }}>
      Ouverture du paiement sécurisé…
    </p>
  );
}
