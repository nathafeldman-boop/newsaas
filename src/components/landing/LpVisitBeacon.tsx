"use client";

import { useEffect } from "react";

// Un signal par onglet, une fois la page d'accueil affichée (voir
// lib/analytics/lpVisit.ts). Le serveur ne garde qu'une visite par personne
// et par jour ; ici, on évite seulement de renvoyer le signal à chaque
// retour sur la page dans le même onglet. Navigateur piloté par un robot
// (navigator.webdriver) : rien.
export function LpVisitBeacon() {
  useEffect(() => {
    try {
      if (navigator.webdriver) return;
      if (sessionStorage.getItem("lp_visit_sent") === "1") return;
      sessionStorage.setItem("lp_visit_sent", "1");
    } catch {
      // Stockage indisponible (navigation privée stricte) : le serveur dédoublonne quand même.
    }
    fetch("/api/lp-visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ referrer: document.referrer || null }),
      keepalive: true,
    }).catch(() => undefined);
  }, []);
  return null;
}
