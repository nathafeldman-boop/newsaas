"use client";

import { useEffect, useRef, useState } from "react";

const GUARD_MS = 15_000;

declare global {
  interface Window {
    stageioEarlyPay?: () => number;
  }
}

// Vrai à chaque clic dans l'email (pas deux fois en 15 s), jamais en revenant en arrière :
// le bouton Retour de Stripe montre l'offre au lieu de repartir.
function firstOpening(once: string): boolean {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (navigation?.type === "back_forward") return false;
  const key = `stageio-auto:${once}`;
  try {
    if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < GUARD_MS) return false;
    sessionStorage.setItem(key, String(Date.now()));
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
  const first = useRef<boolean | null>(null);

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
    // Effet relancé sur la même page (mode strict de React) : l'envoi est déjà parti.
    if (first.current === true) return cleanup;
    first.current = firstOpening(once);
    if (!first.current) hide = setTimeout(() => setOpening(false), 0);
    else if (Date.now() - sentAt.current < GUARD_MS) return cleanup;
    else if (typeof form.requestSubmit === "function") form.requestSubmit();
    // Safari avant la version 16 : pas de requestSubmit.
    else form.querySelector<HTMLButtonElement>("button[type=submit]")?.click();
    return cleanup;
  }, [formId, once]);

  if (!opening) return null;
  return (
    // Écran d'attente par-dessus l'offre (24/12, Nathan : « ramène-les directement sur la page de
    // paiement »). Il s'efface seul après 12 s, ou sans JavaScript : l'offre et son bouton restent là.
    <div role="status" className="pay-opening">
      <style>{`.pay-opening{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#fff;color:#10231f;font-size:16px;font-weight:600;animation:pay-hide 0s linear 12s forwards}.pay-opening i{width:34px;height:34px;border-radius:50%;border:3px solid #d9e6e2;border-top-color:#0f9c56;animation:pay-spin .8s linear infinite}@keyframes pay-spin{to{transform:rotate(360deg)}}@keyframes pay-hide{to{visibility:hidden}}`}</style>
      <noscript>
        <style>{`.pay-opening{display:none!important}`}</style>
      </noscript>
      <i aria-hidden />
      Ouverture du paiement sécurisé…
    </div>
  );
}
