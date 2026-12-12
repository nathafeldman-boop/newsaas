"use client";

import { useEffect } from "react";

// Envoie le formulaire dès l'affichage (email -20 %, 12/12) : la personne
// arrive sur Stripe sans appuyer sur rien. Un robot d'antispam qui ouvre le
// lien n'exécute pas le script : rien n'est créé de son côté.
export function AutoSubmit({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (form instanceof HTMLFormElement) form.requestSubmit();
  }, [formId]);
  return null;
}
