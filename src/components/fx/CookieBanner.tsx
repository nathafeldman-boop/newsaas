"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Bandeau cookies (16/12, Nathan : « ça augmente la confiance »). Deux choix
// à poids égal. « Refuser » est respecté de vraie manière : voir proxy.ts
// (pas d'identifiant visiteur, aucune visite comptée) et PresencePing.
// Choix gardé 12 mois dans le cookie « cc » (yes / no).
function readChoice(): string | null {
  return document.cookie.match(/(?:^|; )cc=(yes|no)/)?.[1] ?? null;
}

const CHANGE_EVENT = "stageio-cookie-choice";

function save(value: "yes" | "no") {
  document.cookie = `cc=${value}; max-age=${60 * 60 * 24 * 365}; path=/; samesite=lax`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

export function CookieBanner() {
  const pathname = usePathname();
  // Côté serveur : « pending » (rien affiché), pour ne pas décaler l'hydratation.
  const choice = useSyncExternalStore(subscribe, () => readChoice() ?? "none", () => "pending");
  const visible = choice === "none";

  if (!visible || pathname.startsWith("/admin")) return null;

  const choose = (value: "yes" | "no") => {
    save(value);
  };
  const button = { flex: 1, padding: "10px 14px", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: "pointer", border: "1.5px solid #0f9c56" } as const;

  return (
    <div
      role="dialog"
      aria-label="Cookies"
      className="cookie-banner"
      style={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 60, maxWidth: 460, margin: "0 auto", background: "#ffffff", color: "#1a1a1a", border: "1px solid #e3e3e3", borderRadius: 14, padding: 16, boxShadow: "0 8px 30px rgba(0,0,0,.18)" }}
    >
      <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.5 }}>
        On utilise un cookie anonyme pour compter les visiteurs. Aucune publicité, aucun outil tiers. Tu choisis.{" "}
        <Link href="/legal/confidentialite" style={{ color: "#0f9c56" }}>En savoir plus</Link>
      </p>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" onClick={() => choose("no")} style={{ ...button, background: "#ffffff", color: "#0f9c56" }}>Refuser</button>
        <button type="button" onClick={() => choose("yes")} style={{ ...button, background: "#0f9c56", color: "#ffffff" }}>Accepter</button>
      </div>
    </div>
  );
}
