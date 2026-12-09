"use client";

import { motion } from "framer-motion";

// Écran « on peut t'aider » juste après une réponse (9/12, Nathan : « à chaque
// fois qu'ils répondent, un écran : nous on peut répondre à ça, t'inquiète »).
// Uniquement ce que l'appli fait vraiment, et des chiffres réels (offres
// actives lues en base ; la banque d'entretien compte 990 questions, voir
// lib/interview/session.ts) : aucun pourcentage
// de réussite inventé.

export type HelpKey = "no_answer" | "cv" | "letters" | "no_offers" | "school" | "interview" | "time" | "network" | "start" | "follow_up";


function help(key: HelpKey, activeOffers: number | null): { title: string; text: string } {
  const offers = activeOffers && activeOffers > 1000 ? `${(Math.floor(activeOffers / 1000) * 1000).toLocaleString("fr-FR")} offres actives` : "des milliers d'offres";
  switch (key) {
    case "no_offers":
      return {
        title: "Des offres là où tu es",
        text: `${offers} triées autour de chez toi, plus les entreprises qui recrutent près de chez toi sans avoir publié d'annonce : celles que tu ne trouves pas ailleurs.`,
      };
    case "cv":
      return {
        title: "Un CV qui passe les filtres",
        text: "Des modèles de CV lisibles par les logiciels de tri des recruteurs, et un audit qui te dit quoi corriger avant d'envoyer.",
      };
    case "letters":
      return { title: "Ta lettre déjà écrite", text: "Pour chaque offre, ta lettre de motivation est préparée avec ton profil. Tu relis, tu envoies." };
    case "no_answer":
      return {
        title: "Plus de réponses",
        text: "Tu postules parmi les premiers grâce aux alertes dans l'heure, et on te rappelle de relancer au bout de 7 jours sans réponse.",
      };
    case "interview":
      return {
        title: "Entraîne-toi aux entretiens",
        text: "Un simulateur d'entretien avec plus de 900 questions, choisies selon ton métier, sur 3 niveaux de difficulté.",
      };
    case "time":
      return { title: "10 minutes par jour suffisent", text: "Tu swipes les offres faites pour toi, la lettre est prête : postuler prend quelques secondes." };
    case "network":
      return { title: "Pas besoin de réseau", text: "On te montre les entreprises qui recrutent près de chez toi, même sans annonce, avec une candidature prête à envoyer." };
    case "school":
      return { title: "On prend le relais", text: "Offres triées pour ton niveau et ta ville, lettre prête, suivi de tes candidatures : tout est au même endroit." };
    case "follow_up":
      return { title: "On suit tout pour toi", text: "Chaque candidature est suivie, et on te rappelle de relancer au bon moment." };
    default:
      return { title: "On te guide pas à pas", text: "Un plan simple : ton CV, tes premières offres, tes premières candidatures, dès aujourd'hui." };
  }
}

export function AnswerProof({
  keys,
  activeOffers,
  heading,
  onNext,
}: {
  keys: HelpKey[];
  activeOffers: number | null;
  heading: string;
  onNext: () => void;
}) {
  const items = (keys.length > 0 ? keys : (["start"] as HelpKey[])).slice(0, 3).map((k) => ({ key: k, ...help(k, activeOffers) }));
  return (
    <div className="flex flex-1 flex-col" style={{ paddingTop: 12 }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--color-accent-700)" }}>
        T&apos;inquiète, on s&apos;en occupe
      </p>
      <h1 style={{ fontSize: 27, margin: "8px 0 0", lineHeight: 1.15 }}>{heading}</h1>
      <ul style={{ listStyle: "none", padding: 0, margin: "20px 0 0", display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map((item, i) => (
          <motion.li
            key={item.key}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 * i }}
            style={{ display: "flex", gap: 12, padding: 14, borderRadius: 16, border: "1px solid var(--color-divider)", background: "#ffffff" }}
          >
            <span
              aria-hidden
              style={{ flexShrink: 0, width: 28, height: 28, borderRadius: "50%", background: "var(--color-accent)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12l4 4 10-10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <strong style={{ fontSize: 15 }}>{item.title}</strong>
              <span style={{ fontSize: 13.5, lineHeight: 1.45, color: "color-mix(in srgb, var(--color-text) 70%, transparent)" }}>{item.text}</span>
            </span>
          </motion.li>
        ))}
      </ul>
      <div style={{ flex: 1, minHeight: 24 }} />
      <button type="button" className="btn btn-primary btn-block" onClick={onNext} style={{ height: 54, borderRadius: 999, fontSize: 16, fontWeight: 700 }}>
        Continuer
      </button>
    </div>
  );
}
