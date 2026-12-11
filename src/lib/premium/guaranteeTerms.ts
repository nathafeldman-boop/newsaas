// Garantie « pas d'entretien en 2 mois = remboursé » (Nathan, 20/10 ; 2 mois
// au lieu de 3 depuis le 22/10) :
// proposée uniquement à ceux qui l'ont vue sur /premium -- 3e écran avant le
// paywall (21/10) ou message en quittant le paywall -- (événement
// refund_guarantee_offered), sur n'importe quelle formule
// souscrite ensuite. Conditions écrites dans les CGV (section « Garantie »)
// et rappelées sur chaque écran qui en parle : la fenêtre de demande est
// courte (12 h, choix de Nathan), donc ses dates exactes sont affichées dans
// l'app dès l'achat et un email de rappel part la veille (cron
// refund-guarantee-reminder). Remboursement fait à la main dans Stripe.
// Module sans dépendance serveur : importé aussi par les composants client.
export const GUARANTEE_MONTHS = 2;

// Garantie 48 h (26/11, Nathan : « si en 48 heures t'as pas d'entretien, on te
// rembourse […] pour en savoir plus, vous allez dans les conditions
// générales »). Remplace la garantie « 2 mois » pour les achats faits à partir
// de NEW_GUARANTEE_START (ceux d'avant gardent la leur). Toutes les formules.
// Conditions (choix de Nathan, version « plus exigeante ») écrites dans les
// CGV, section « Garantie » ; « sous conditions » toujours visible à côté.
export const NEW_GUARANTEE_START = Date.parse("2026-11-26T15:29:00Z");
export const GUARANTEE_48H_HOURS = 48;
export const GUARANTEE_48H_APPLICATIONS = 40;
export const GUARANTEE_48H_REQUEST_DAYS = 3;
// 4/12 (Nathan : « après les 48 h, ils ont 12 h pour faire leur demande ») :
// pour les achats à partir de cette date, demande depuis la page Premium
// (jauge + bouton) entre la 48e et la 60e heure après le premier paiement.
// Les achats d'avant gardent leurs 3 jours (CGV acceptées au paiement).
export const GUARANTEE_48H_V2_START = Date.parse("2026-12-04T14:00:00Z");
export const GUARANTEE_48H_REQUEST_HOURS = 12;
/** Statuts d'une candidature réellement envoyée. */
export const SENT_APPLICATION_STATUSES = ["envoyee", "en_cours", "entretien", "acceptee", "refusee"] as const;

/** Fenêtre de demande de la garantie 48 h : de la 48e heure à la 60e (ou au 3e jour avant le 4/12). */
export function guarantee48Window(paidAt: string): { deadline: Date; opensAt: Date; closesAt: Date } {
  const paid = Date.parse(paidAt);
  const deadline = new Date(paid + GUARANTEE_48H_HOURS * 3_600_000);
  const closesAt =
    paid >= GUARANTEE_48H_V2_START
      ? new Date(deadline.getTime() + GUARANTEE_48H_REQUEST_HOURS * 3_600_000)
      : new Date(paid + GUARANTEE_48H_REQUEST_DAYS * 86_400_000);
  return { deadline, opensAt: deadline, closesAt };
}
export const GUARANTEE_48H = {
  title: "Pas d'entretien en 48 h ? On te rembourse intégralement.",
  subtitle: "Garantie 48 h",
  hook: `Tu envoies au moins ${GUARANTEE_48H_APPLICATIONS} candidatures avec Stageio dans les 48 h qui suivent ton paiement et tu n'obtiens aucun entretien : on te rembourse la totalité.`,
  mention: "Sous conditions",
  link: "/legal/cgv#garantie",
};
export const GUARANTEE_48H_CONDITIONS =
  `au moins ${GUARANTEE_48H_APPLICATIONS} candidatures envoyées avec Stageio dans les ${GUARANTEE_48H_HOURS} h qui suivent ton premier paiement ` +
  `(avec une capture de l'envoi pour celles faites sur le site du recruteur), profil et CV complétés, aucun entretien obtenu, ` +
  `demande depuis la page Premium dans les ${GUARANTEE_48H_REQUEST_HOURS} h qui suivent ces 48 h, sans avoir résilié avant.`;

/** L'achat relève-t-il de la garantie 48 h (achats à partir du 26/11) ? */
export function isNewGuaranteePurchase(activatedAt: string | null): boolean {
  return !!activatedAt && Date.parse(activatedAt) >= NEW_GUARANTEE_START;
}
/**
 * Accès à vie achetés à partir de cette date : pas de garantie ni de
 * remboursement (Nathan, 30/10 ; CGV, section « Garantie »). Ceux achetés
 * avant restent couverts.
 */
export const LIFETIME_GUARANTEE_END = Date.parse("2026-10-31T00:00:00+01:00");

/**
 * Fin de toute garantie de remboursement (9/12, Nathan : « on enlève les
 * conditions de remboursement »). Plus aucune garantie n'est proposée ; les
 * achats faits avant cette date gardent celle acceptée au paiement (CGV).
 * Minuit à Paris : au plus tard la mise en ligne, jamais avant.
 */
export const GUARANTEE_END = Date.parse("2026-12-10T00:00:00+01:00");

// Garantie 1 mois (11/12, Nathan : « une garantie de remboursement de 1 mois
// […] mets les mêmes que celui de 2 mois », avec 200 candidatures) : pour les
// achats à partir de GUARANTEE_1M.start, toutes les formules. Mêmes règles que
// la garantie « 2 mois » d'octobre (Premium gardé tout le mois, aucun
// entretien certifié sur l'honneur, demande dans les 12 h qui suivent la fin
// du mois, rappel par email la veille), avec 200 candidatures envoyées avec
// Stageio, CV et profil complétés. Jauge et bouton : ceux de la garantie 48 h.
export const GUARANTEE_1M = {
  start: Date.parse("2026-12-11T16:00:00+01:00"),
  days: 30,
  applications: 200,
  /** Jours de connexion consécutifs exigés pendant les 30 jours (11/12, Nathan). */
  streakDays: 20,
  requestHours: 12,
};

/** Jour (AAAA-MM-JJ) à l'heure de Paris. */
export function parisDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Plus longue suite de jours consécutifs dans une liste de jours AAAA-MM-JJ. */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const d of sorted) {
    const t = Date.parse(`${d}T00:00:00Z`);
    run = run && t - prev === 86_400_000 ? run + 1 : 1;
    prev = t;
    if (run > best) best = run;
  }
  return best;
}

export function isOneMonthGuaranteePurchase(activatedAt: string | null): boolean {
  return !!activatedAt && Date.parse(activatedAt) >= GUARANTEE_1M.start;
}

/** Fenêtre de demande de la garantie 1 mois : les 12 h qui suivent les 30 jours. */
export function guarantee1mWindow(paidAt: string): { deadline: Date; opensAt: Date; closesAt: Date } {
  const deadline = new Date(Date.parse(paidAt) + GUARANTEE_1M.days * 86_400_000);
  return { deadline, opensAt: deadline, closesAt: new Date(deadline.getTime() + GUARANTEE_1M.requestHours * 3_600_000) };
}

export const GUARANTEE_1M_TEXT = {
  title: "Pas d'entretien en 1 mois ? On te rembourse.",
  hook: `Tu envoies au moins ${GUARANTEE_1M.applications} candidatures avec Stageio pendant ton premier mois, tu te connectes ${GUARANTEE_1M.streakDays} jours de suite et tu n'obtiens aucun entretien : on te rembourse ce premier paiement.`,
  mention: "Sous conditions, voir les CGV",
  link: "/legal/cgv#garantie",
};

/** Cet achat ouvre-t-il droit à une garantie (hors accès à vie récents, et rien entre le 10/12 et le début de la garantie 1 mois) ? */
export function guaranteeCoversPurchase(subscriptionStatus: string | null, activatedAt: string): boolean {
  const paid = Date.parse(activatedAt);
  if (paid >= GUARANTEE_1M.start) return true;
  if (paid >= GUARANTEE_END) return false;
  return subscriptionStatus !== "lifetime" || paid < LIFETIME_GUARANTEE_END;
}
export const GUARANTEE_WINDOW_HOURS = 12;
export const GUARANTEE_MIN_LIKES = 50;
export const GUARANTEE_REFUND_DAYS = 14;

export const GUARANTEE_OFFERED_EVENT = "refund_guarantee_offered";
export const GUARANTEE_REQUESTED_EVENT = "refund_requested";
export const GUARANTEE_REMINDED_EVENT = "refund_reminder_sent";

// Cookie posé par le navigateur à l'affichage du message de sortie : sert
// seulement à montrer le badge « garantie activée » sur le paywall sans
// requête en base. Le droit à la garantie, lui, vient de l'événement.
export const GUARANTEE_COOKIE = "stageio_guarantee";

export const GUARANTEE_CONDITIONS =
  `${GUARANTEE_MONTHS} mois de Premium sans interruption (ou accès à vie), au moins ${GUARANTEE_MIN_LIKES} offres likées pendant ces ${GUARANTEE_MONTHS} mois, ` +
  `aucun entretien obtenu, et demande depuis ta page Premium dans les ${GUARANTEE_WINDOW_HOURS} h qui suivent tes ${GUARANTEE_MONTHS} mois ` +
  `(dates exactes affichées dans l'app, rappel par email la veille).`;

export function guaranteeWindow(activatedAt: string): { opensAt: Date; closesAt: Date } {
  const opensAt = new Date(activatedAt);
  opensAt.setMonth(opensAt.getMonth() + GUARANTEE_MONTHS);
  return { opensAt, closesAt: new Date(opensAt.getTime() + GUARANTEE_WINDOW_HOURS * 3600 * 1000) };
}

export function formatParis(date: Date): string {
  return date.toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function setBrowserCookie(name: string) {
  document.cookie = `${name}=1; path=/; max-age=31536000; samesite=lax`;
}
