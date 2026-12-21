"use client";

import { useEffect } from "react";

// Envoie le formulaire dès l'affichage (email -20 %, 12/12) : la personne
// arrive sur Stripe sans appuyer sur rien. Un robot d'antispam qui ouvre le
// lien n'exécute pas le script : rien n'est créé de son côté.
//
// Une seule fois par lien (onceKey, 21/12) : depuis Stripe, le bouton Retour du
// navigateur ramène sur cette page, qui repartait aussitôt vers un nouveau
// Stripe : la personne ne pouvait plus quitter le paiement (jusqu'à 4 sessions
// créées en 15 secondes pour un même compte). Au retour, elle voit maintenant
// l'offre et son bouton « Payer ».
export function AutoSubmit({ formId, onceKey }: { formId: string; onceKey?: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    if (onceKey) {
      try {
        const key = `autosubmit:${onceKey}`;
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, "1");
      } catch {
        // Stockage indisponible (navigation privée stricte) : comportement d'avant.
      }
    }
    form.requestSubmit();
  }, [formId, onceKey]);
  return null;
}
