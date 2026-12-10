// Étapes de l'onboarding : source de vérité partagée entre le wizard
// ("use client", src/components/onboarding/OnboardingWizard.tsx) et le
// funnel du dashboard admin (Server Component, src/app/admin/page.tsx).
// Vit dans un module à part (pas dans le wizard) : un Server Component ne
// peut pas importer une simple constante depuis un module "use client" --
// le bundler RSC transforme tous ses exports en références client, ce qui
// casse silencieusement dès qu'on essaie de s'en servir comme un tableau
// normal côté serveur ("STEP_IDS is not iterable").
// Écrans de preuve (28/10, Nathan) : après la 3e, la 5e et la 9e question ;
// contrat à l'empreinte après le récap, avant le premier swipe.
export const STEP_IDS = [
  "intro",
  "quick_job",
  "looking_for",
  "proof_offers",
  "quick_criteria",
  "trust",
  "city",
  "sectors",
  "proof_compare",
  "skills",
  "jobs",
  "proof_reviews",
  "mobility",
  "level",
  "dispo",
  "blockers",
  "help_blockers",
  "find_when",
  "search_since",
  "struggle",
  "help_struggle",
  "urgency",
  "source",
  "proof_demo",
  "proof_week",
  // 10/12 (Nathan) : « Tu veux qu'on commence par quoi ? » puis un parcours
  // selon la réponse (entretiens, CV ou offres), et le paywall à la fin.
  "start_with",
  "interview_exp",
  "interview_fear",
  "cv_status",
  "cv_template",
  "cv",
  "radar",
  "potential",
  "outro",
  "pledge",
  "pledge_done",
] as const;

/** Écrans sans question (pas de barre de progression, pas de « Continuer » commun). */
export const NO_CHROME_STEPS: readonly StepId[] = ["intro", "trust", "proof_offers", "proof_week", "proof_compare", "proof_reviews", "proof_demo", "urgency", "radar", "potential", "outro", "pledge", "pledge_done", "help_blockers", "help_struggle"];
export type StepId = (typeof STEP_IDS)[number];

export const STEP_LABELS: Record<StepId, string> = {
  intro: "Bienvenue",
  looking_for: "Ton projet",
  trust: "Confiance",
  quick_job: "Le métier",
  quick_criteria: "Tes critères",
  proof_offers: "Preuve : offres en ligne",
  proof_week: "Preuve : offres de la semaine",
  city: "Ta ville",
  sectors: "Secteurs",
  skills: "Compétences",
  jobs: "Métiers",
  mobility: "Mobilité",
  level: "Ton niveau",
  dispo: "Disponibilité",
  blockers: "Ce qui te bloque",
  help_blockers: "Réponse : ce qui te bloque",
  find_when: "Pour quand",
  search_since: "Depuis quand tu cherches",
  struggle: "Là où tu as le plus de mal",
  help_struggle: "Réponse : là où tu as le plus de mal",
  urgency: "Le temps presse",
  source: "Tu nous as connus comment",
  cv: "Ton CV",
  outro: "Récap",
  proof_compare: "Preuve : seul ou avec Stageio",
  proof_reviews: "Preuve : avis",
  proof_demo: "Preuve : démo de l'appli",
  pledge: "Contrat à l'empreinte",
  pledge_done: "Contrat signé",
  radar: "Radar : recherche d'entreprises",
  start_with: "On commence par quoi",
  interview_exp: "Entretiens déjà passés",
  interview_fear: "Ce qui stresse en entretien",
  cv_status: "Où en est ton CV",
  cv_template: "Modèle de CV",
  potential: "Calcul du potentiel",
};

// Test A/B d'onboarding (19/11, Nathan : « copie juste l'onboarding de
// Wapply, le reste tu le gardes comme avant », preuves identiques dans les
// deux versions).
// A = onboarding actuel, avec les preuves P1 (offres en ligne, à la place de
// « Confiance »), P2 (avis) et P3 (offres de la semaine, avant le CV).
// B = parcours Wapply : le métier, puis contrat + niveau + ville + rayon sur
// un seul écran, puis la suite habituelle (CV, récap, contrat, swipe).
// 20/11 (Nathan : « remets le parcours du 31/10 ») : A = les écrans du 31/10,
// sans les preuves ajoutées depuis (offres en ligne, urgence, offres de la semaine).
// 10/12 (Nathan : « on pose plusieurs fois la même question ») : retirés
// « Dans quel domaine tu as le plus de mal ? » (doublon de « ce qui
// t'empêche de trouver » et de « par quoi on commence ») et « Pour quand ? »
// (doublon de la disponibilité).
export const STEPS_A: readonly StepId[] = STEP_IDS.filter(
  (s) => !["quick_job", "quick_criteria", "proof_offers", "urgency", "proof_week", "potential", "struggle", "help_struggle", "find_when"].includes(s),
);
// 28/11 (Nathan) : « calcul du potentiel » et écrans de confiance retirés ;
// on garde « Quand veux-tu ton premier entretien ? ».
export const STEPS_B: readonly StepId[] = ["quick_job", "proof_offers", "quick_criteria", "proof_reviews", "proof_week", "start_with", "interview_exp", "interview_fear", "cv_status", "cv_template", "cv", "radar", "outro", "pledge", "pledge_done"];

/** Début du test : les comptes créés avant gardent l'onboarding A. */
export const AB_ONBOARDING_START = "2026-11-19T18:35:00Z";

/**
 * Groupe du test, tiré de l'id du compte (uuid aléatoire) : 50/50, stable,
 * sans cookie ni colonne. En SQL : substr(id::text, 1, 1) < '8' → B.
 */
export function onboardingVariant(userId: string, createdAt: string | null | undefined): "a" | "b" {
  // Test arrêté le 20/11 : tout le monde sur A.
  void userId;
  void createdAt;
  return "a";
}

/** Test A/B du 28/11 (Nathan) : paywall juste à la fin de l'onboarding pour la
 * moitié des nouveaux comptes, l'autre moitié garde le parcours normal (swipe).
 * Groupe tiré de l'id (uuid aléatoire), stable. En SQL : substr(id::text, 1, 1) < '8'
 * → paywall en fin d'onboarding, pour les comptes créés après PAYWALL_END_AB_START. */
export const PAYWALL_END_AB_START = "2026-11-28T19:30:00Z";

export function paywallAtOnboardingEnd(userId: string, createdAt: string | null | undefined): boolean {
  // 2/12 (Nathan : « mets le A ») : test terminé, tous les nouveaux comptes
  // voient le paywall juste après l'onboarding.
  void userId;
  return !!createdAt && createdAt >= PAYWALL_END_AB_START;
}
