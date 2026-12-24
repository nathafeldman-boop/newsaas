import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";
import { getResendClient } from "@/lib/resend/client";
import { extractEmailAddress, fromWithName } from "@/lib/resend/sender";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { isPremium } from "@/lib/subscription/isPremium";
import { goLink } from "@/lib/premium/goLink";
import { PROFILE_COLUMNS, escapeHtml, firstName, loadCatalog, pickOffers, type CampaignProfile, type Catalog, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { parisHour } from "@/lib/campaigns/promo20";
import { CHECKOUT_DAILY_EVENT, NOEL3_EVENT, PAYMENT_REFUSED_EVENT, PROMO20_EVENT } from "@/lib/campaigns/serieEvents";
import { NOEL3_ENDS_AT, NOEL3_OFFERS, NOEL3_PERCENT, type Noel3Plan } from "@/lib/campaigns/noel3Offer";
import { EVENING_DESIGNS, renderEveningEmail, type EveningDesign } from "@/lib/campaigns/noel3Maquettes";
import { offerPath } from "@/lib/offers/publicUrl";
import { cleanJobTitle } from "@/lib/seo/cleanJobTitle";
import { CONTRACT_LABEL } from "@/lib/offers/contractLabels";
import { SITE_URL } from "@/lib/site";

// Email de Noël « 3 €. Voilà, c'est l'email. » (Nathan, 24/12 : « programme
// celui-là pour 8 h, fais des salves et la stratégie anti-spam »).
// À qui : ceux qui ont vu les prix ou ouvert le paiement sans payer, et les
// anciens abonnés. Actifs depuis moins de 90 jours, les plus récents d'abord :
// ils ouvrent, ce qui protège la réputation d'envoi avant les plus anciens.
// Jamais : désabonnés, Premium, paiement en échec, élèves, admins.
// Un seul email par compte.

const TAG = "noel3_2026_12_24";
const UTM = "utm_source=email&utm_medium=relance&utm_campaign=noel3-1224";
const DAY_MS = 86_400_000;
const ACTIVE_DAYS = 90;
const MAX_PER_RUN = 300;
const EVENING_MAX_PER_RUN = 600;
/** Soirée du 24 : 19 h 15 à 21 h (Paris). Au-delà, plus rien ne part. */
export const NOEL3_EVENING = { from: Date.parse("2026-12-24T18:15:00Z"), until: Date.parse("2026-12-24T20:00:00Z") } as const;
export const isNoel3Evening = (now: number) => now >= NOEL3_EVENING.from && now < NOEL3_EVENING.until;

// Total envoyé à atteindre à chaque heure (Paris) : montée douce, rien le 25.
export const NOEL3_STEPS: readonly (readonly [string, number])[] = [
  ["2026-12-24T07:00:00Z", 80],
  ["2026-12-24T08:00:00Z", 200],
  ["2026-12-24T09:00:00Z", 350],
  ["2026-12-24T10:00:00Z", 550],
  ["2026-12-24T11:00:00Z", 800],
  // Soir du 24 (Nathan : « 3000 emails à 19 h 15, 1000 par maquette »).
  ["2026-12-24T18:15:00Z", 1400],
  ["2026-12-24T18:20:00Z", 2000],
  ["2026-12-24T18:25:00Z", 2600],
  ["2026-12-24T18:30:00Z", 3200],
  ["2026-12-24T18:35:00Z", 3800],
  // Le reste, avec trois offres proches.
  ["2026-12-26T09:00:00Z", 4000],
  ["2026-12-26T10:00:00Z", 4200],
];
const LAST_SEND = Date.parse("2026-12-27T14:00:00Z");

// Frein automatique : trop de désabonnements parmi les destinataires, tout s'arrête.
export const NOEL3_MAX_UNSUB_RATE = 0.025;
const BRAKE_MIN_SENT = 80;
// Arrêt à la main, sans mise en ligne : une ligne user_events de ce type suffit.
const STOP_EVENT = "campagne_noel3_stop";

export type Noel3SalvePlan = { kind: "skipped"; reason: "avant_debut" | "terminee" | "hors_horaires" | "deja_parti" } | { kind: "run"; size: number };

export function planNoel3Salve(now: number, sentTotal: number): Noel3SalvePlan {
  if (now >= LAST_SEND) return { kind: "skipped", reason: "terminee" };
  const target = NOEL3_STEPS.reduce((n, [at, total]) => (now >= Date.parse(at) ? total : n), 0);
  if (target === 0) return { kind: "skipped", reason: "avant_debut" };
  // Une salve ratée se rattrape, mais jamais l'après-midi du 24, la nuit ni le 25.
  const h = parisHour(now);
  const day = new Date(now).toISOString().slice(0, 10);
  const evening = isNoel3Evening(now);
  if ((!evening && (h < 8 || h >= 14)) || !NOEL3_STEPS.some(([at]) => at.startsWith(day))) return { kind: "skipped", reason: "hors_horaires" };
  const size = Math.min(evening ? EVENING_MAX_PER_RUN : MAX_PER_RUN, target - sentTotal);
  return size > 0 ? { kind: "run", size } : { kind: "skipped", reason: "deja_parti" };
}

/** Trop de désabonnements : on arrête (pur, testable). */
export function noel3BrakeOn(sent: number, unsubscribed: number): boolean {
  return sent >= BRAKE_MIN_SENT && unsubscribed / sent > NOEL3_MAX_UNSUB_RATE;
}

type Noel3Profile = CampaignProfile & { birth_date?: string | null };

/** Pourquoi ce compte ne reçoit pas l'email, ou null. */
export function noel3Exclusion(p: Noel3Profile, o: { received: Set<string>; interested: Set<string>; recent?: Set<string> }, now: number): string | null {
  if (!p.email) return "sans_email";
  if (isAdminEmail(p.email)) return "admin";
  if (o.received.has(p.id)) return "deja_recu";
  if (p.notify_new_offers === false) return "desabonne";
  if (isPremium(p)) return "premium";
  const status = p.subscription_status;
  if (status && status !== "canceled") return "abonnement_en_cours_ou_impaye";
  if (p.search_completed_at) return "recherche_terminee";
  // Dès la soirée du 24, tous les comptes actifs, même sans avoir vu les prix.
  if (now < NOEL3_EVENING.from && status !== "canceled" && !o.interested.has(p.id)) return "jamais_vu_les_prix";
  if (now >= NOEL3_EVENING.from && o.recent?.has(p.id)) return "email_moins_de_24h";
  if (p.birth_date && Date.parse(p.birth_date) > now - 15 * 365.25 * DAY_MS) return "moins_de_15_ans";
  if (!p.last_active_at || now - Date.parse(p.last_active_at) > ACTIVE_DAYS * DAY_MS) return "inactif_90_jours";
  return null;
}

/** Fin de l'offre de Noël de ce compte (email reçu, avant le 31/12 à minuit), sinon null. */
export async function noel3DeadlineFor(userId: string, now: number = Date.now()): Promise<number | null> {
  if (now >= NOEL3_ENDS_AT) return null;
  const { data } = await createAdminClient().from("user_events").select("id").eq("user_id", userId).eq("event_type", NOEL3_EVENT).limit(1);
  return data && data.length > 0 ? NOEL3_ENDS_AT : null;
}

const SUBJECT = "3 €. Voilà, c'est l'email.";
const PREHEADER = "Le premier mois, puis 9,99 €/mois. Tu sais tout.";
const HERO = `${SITE_URL}/emails/noel-3-euros.jpg`;
const CARDS: { plan: Noel3Plan; name: string; line: string; then: string; button: string }[] = [
  { plan: "monthly", name: "1 mois", line: "C'est Noël jusqu'en janvier.", then: `puis ${NOEL3_OFFERS.monthly.full}/mois, sans engagement`, button: "Je prends mon mois à 3 €" },
  { plan: "quarterly", name: "3 mois", line: "C'est Noël pendant 3 mois.", then: `puis ${NOEL3_OFFERS.quarterly.full} tous les 3 mois`, button: "Je prends 3 mois à 6 €" },
  { plan: "lifetime", name: "À vie", line: "C'est Noël toute la vie.", then: "un seul paiement, et plus rien après", button: "Je prends l'accès à vie" },
];

const SERIF = "font-family:Fraunces,Georgia,'Times New Roman',serif;";
const SANS = "font-family:Inter,Arial,Helvetica,sans-serif;";
// Espace insécable avant € et la ponctuation double.
const nb = (s: string) => escapeHtml(s).replace(/ (€|%|:|\?|!)/g, "&nbsp;$1");

function cardHtml(c: (typeof CARDS)[number], first: boolean, link: string): string {
  const o = NOEL3_OFFERS[c.plan];
  const left = first ? { bg: "#f2c46d", price: "#2b1700", old: "#5a3f0c", size: 54 } : { bg: "#15493a", price: "#fff6e6", old: "#b9cfc4", size: 36 };
  const right = first ? { bg: "#fff8e8", title: "#0b2d22", text: "#0b2d22", then: "#4d5b53" } : { bg: "#103a2c", title: "#fff6e6", text: "#fff6e6", then: "#b9cfc4" };
  const button = first ? "background:#0b2d22;color:#ffffff;border:1px solid #0b2d22" : "color:#f2c46d;border:1px solid #a88c50";
  const old = o.coupon
    ? `<div style="${SANS}font-size:15px;line-height:1.4;color:${left.old}"><s>${nb(o.full)}</s></div><div style="${SANS}font-size:14px;font-weight:bold;line-height:1.4;color:${first ? left.price : "#f2c46d"}">-${NOEL3_PERCENT}&nbsp;%</div>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr>
<td width="31%" align="center" valign="middle" bgcolor="${left.bg}" style="background:${left.bg};border-radius:18px 0 0 18px;padding:14px 4px"><div style="${SERIF}font-size:${left.size}px;font-weight:600;line-height:1.05;color:${left.price};white-space:nowrap">${nb(o.first)}</div>${old}</td>
<td valign="middle" bgcolor="${right.bg}" style="background:${right.bg};border-radius:0 18px 18px 0;padding:16px 13px">
<div style="${SERIF}font-size:21px;font-weight:600;line-height:1.2;color:${right.title}">${c.name}</div>
<div style="${SANS}font-size:15px;font-weight:bold;line-height:1.4;color:${right.text};margin-top:3px">${escapeHtml(c.line)}</div>
<div style="${SANS}font-size:14px;line-height:1.4;color:${right.then};margin:2px 0 11px">${nb(c.then)}</div>
<a href="${escapeHtml(link)}" style="${SANS}display:block;${button};border-radius:11px;padding:13px 6px;font-size:15px;font-weight:bold;line-height:1.3;text-align:center;text-decoration:none">${nb(c.button)}</a>
</td></tr></table><div style="height:10px;line-height:10px;font-size:10px">&nbsp;</div>`;
}

export function renderNoel3Email(p: Pick<CampaignProfile, "id">, now: number): RenderedEmail {
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const link = (plan: Noel3Plan) => goLink(p.id, plan, `${UTM}&auto=1`, now);
  const para = (html: string) => `<p style="${SANS}font-size:17px;line-height:1.5;color:#e6efe9;margin:0 0 12px">${html}</p>`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(SUBJECT)}</title></head>
<body style="margin:0;padding:0;background:#0b2d22">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(PREHEADER)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b2d22" style="background:#0b2d22"><tr><td align="center">
<!--[if mso]><table role="presentation" width="480" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">
<tr><td><img src="${HERO}" width="480" alt="Stageio. Noël à 3 € le premier mois, puis 9,99 €/mois" style="display:block;width:100%;height:auto;border:0;${SERIF}font-size:24px;color:#fff6e6"></td></tr>
<tr><td align="center" style="padding:18px 24px 14px">
<h1 style="${SERIF}font-size:33px;font-weight:600;line-height:1.15;color:#fff6e6;margin:0 0 16px">3&nbsp;€. Tu as<br>tout compris.</h1>
${para("On avait prévu une belle histoire de Noël, avec un renne et une morale.")}
${para(`<strong style="color:#fff6e6">Et puis on s'est dit que<br>tu voulais juste le prix.</strong>`)}
${para("3&nbsp;€ le premier mois, puis 9,99&nbsp;€ par mois, et tu arrêtes quand tu veux.")}
</td></tr>
<tr><td align="center" style="padding:16px 24px 18px"><div style="${SERIF}font-size:26px;font-weight:600;line-height:1.2;color:#fff6e6">Choisis ton cadeau</div><div style="${SANS}font-size:14.5px;line-height:1.5;color:#b9cfc4;margin-top:4px">Jusqu'au 31 décembre à minuit</div></td></tr>
<tr><td style="padding:0 14px">${CARDS.map((c, i) => cardHtml(c, i === 0, link(c.plan))).join("\n")}</td></tr>
<tr><td align="center" style="padding:12px 24px 34px">
<div style="${SANS}font-size:14.5px;line-height:1.5;color:#b9cfc4">Le bon prix est déjà appliqué quand tu cliques.</div>
<div style="${SANS}font-size:17px;line-height:1.5;color:#fff6e6;margin:22px 0">Joyeux Noël,<br>Nathan, de Stageio</div>
<div style="${SANS}font-size:12.5px;line-height:1.6;color:#b9cfc4">Paiement sécurisé par Stripe. Tu reçois cet email parce que tu as un compte sur stageio.fr.<br><a href="${escapeHtml(unsubscribeUrl)}" style="color:#b9cfc4;text-decoration:underline">Ne plus recevoir ces emails</a></div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [
    "3 €. Tu as tout compris.",
    "",
    "On avait prévu une belle histoire de Noël, avec un renne et une morale. Et puis on s'est dit que tu voulais juste le prix.",
    "3 € le premier mois, puis 9,99 € par mois, et tu arrêtes quand tu veux.",
    "",
    "Choisis ton cadeau, jusqu'au 31 décembre à minuit :",
    "",
    ...CARDS.flatMap((c) => [`${c.name} : ${NOEL3_OFFERS[c.plan].first}, ${c.then}.`, link(c.plan), ""]),
    "Le bon prix est déjà appliqué quand tu cliques.",
    "",
    "Joyeux Noël,",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir ces emails : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject: SUBJECT, html, text };
}

// Version des 26 et 27/12 (Nathan, 24/12 : « bosse sur l'email parce que là
// c'est chiant »). Même offre, mais l'email commence par ce que la personne
// est venue chercher : trois vraies offres près de chez elle.
export const NOEL3_OFFERS_FROM = Date.parse("2026-12-26T00:00:00Z");
const UTM_OFFERS = "utm_source=email&utm_medium=relance&utm_campaign=noel3-offres-1226";
export type EmailOffer = ReturnType<typeof pickOffers>["offers"][number];

/** Trois offres du dernier mois près de la personne, une par entreprise ; null s'il y en a moins de deux. */
export function noel3Offers(catalog: Catalog, p: CampaignProfile, now: number): EmailOffer[] | null {
  const since = new Date(now - 30 * DAY_MS).toISOString();
  const picked = pickOffers(catalog, p, since, 12);
  const recent = picked.forYou ? picked.offers.filter((o) => o.created_at > since) : [];
  const seen = new Set<string>();
  const list = recent.filter((o) => !seen.has(o.company.toLowerCase()) && !/communiqu/i.test(o.company) && seen.add(o.company.toLowerCase())).slice(0, 3);
  return list.length >= 2 ? list : null;
}

export function renderNoel3OffersEmail(p: CampaignProfile, offers: EmailOffer[], now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const city = (p.city ?? "").replace(/\s*\(\d[\dAB]{1,2}\)$/, "").trim();
  const near = city ? `vers ${city}` : "pour toi";
  const n = offers.length;
  const subject = `${name ? `${name}, ` : ""}${n} offres ${near}`;
  const titles = offers.map((o) => cleanJobTitle(o.title));
  const preheader = titles.join(", ");
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const pay = (plan: Noel3Plan) => goLink(p.id, plan, `${UTM_OFFERS}&auto=1`, now);
  const urls = offers.map((o) => `${SITE_URL}${offerPath(o)}?${UTM_OFFERS}`);
  const S = "font-family:Arial,Helvetica,sans-serif;";
  const rows = offers
    .map(
      (o, i) => `<tr><td style="padding:0 0 10px"><a href="${escapeHtml(urls[i])}" style="display:block;background:#ffffff;border-radius:16px;padding:16px 18px;text-decoration:none">
<span style="${S}display:inline-block;background:#e3f6eb;color:#0b6b3b;border-radius:99px;padding:4px 10px;font-size:13px;font-weight:bold">${CONTRACT_LABEL[o.contract_type]}</span>
<span style="${S}display:block;font-size:18px;line-height:1.3;font-weight:bold;color:#132b33;margin-top:9px">${escapeHtml(titles[i])}</span>
<span style="${S}display:block;font-size:15px;line-height:1.4;color:#4c6067;margin-top:3px">${escapeHtml(o.company)}</span></a></td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#eaf5f8">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eaf5f8" style="background:#eaf5f8"><tr><td align="center" style="padding:26px 16px 34px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">
<tr><td style="padding:0 0 20px"><img src="${SITE_URL}/logo.png" width="132" alt="Stageio" style="display:block;border:0"></td></tr>
<tr><td style="${S}font-size:30px;line-height:1.12;font-weight:bold;color:#132b33;padding:0 0 10px">${name ? `${escapeHtml(name)}, ces` : "Ces"} ${n}&nbsp;offres sont arrivées ${escapeHtml(near)}.</td></tr>
<tr><td style="${S}font-size:16px;line-height:1.5;color:#33484f;padding:0 0 18px">Elles collent à ce que tu cherches. Touche une offre pour la lire.</td></tr>
${rows}
<tr><td style="padding:14px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0b7a43" style="background:#0b7a43;border-radius:20px;padding:24px 20px">
<div style="${S}font-size:22px;line-height:1.2;font-weight:bold;color:#ffffff">Ta lettre pour chacune, prête en 1&nbsp;clic.</div>
<div style="${S}font-size:16px;line-height:1.5;color:#e2f5ea;margin:8px 0 18px">Premium à 3&nbsp;€ le premier mois, puis 9,99&nbsp;€/mois. Tu arrêtes quand tu veux.</div>
<a href="${escapeHtml(pay("monthly"))}" style="${S}display:block;background:#ffffff;color:#0b6b3b;border-radius:99px;padding:16px 10px;font-size:17px;font-weight:bold;text-align:center;text-decoration:none">Postuler avec Premium à 3&nbsp;€</a>
<div style="${S}font-size:14px;line-height:1.6;color:#e2f5ea;margin-top:14px;text-align:center">Ou <a href="${escapeHtml(pay("quarterly"))}" style="color:#ffffff">3&nbsp;mois à 6&nbsp;€</a> (puis 20&nbsp;€ tous les 3&nbsp;mois), ou <a href="${escapeHtml(pay("lifetime"))}" style="color:#ffffff">à vie pour 32&nbsp;€</a>.<br>Jusqu'au 31&nbsp;décembre à minuit.</div>
</td></tr></table></td></tr>
<tr><td style="${S}font-size:16px;line-height:1.5;color:#33484f;padding:22px 0 0"><strong style="color:#132b33">Nouveau&nbsp;:</strong> tu as vu une offre sur Indeed ou ailleurs&nbsp;? <a href="${SITE_URL}/ajouter?${escapeHtml(UTM_OFFERS)}" style="color:#0b6b3b;font-weight:bold">Colle son lien</a>, on prépare ta candidature aussi.</td></tr>
<tr><td style="${S}font-size:16px;line-height:1.5;color:#33484f;padding:20px 0 0">Bonnes fêtes,<br>Nathan, de Stageio</td></tr>
<tr><td style="${S}font-size:12.5px;line-height:1.6;color:#5c6f75;padding:26px 0 0">Paiement sécurisé par Stripe. Une offre peut être retirée à tout moment par l'entreprise. Tu reçois cet email parce que tu as un compte sur stageio.fr.<br><a href="${escapeHtml(unsubscribeUrl)}" style="color:#5c6f75;text-decoration:underline">Ne plus recevoir ces emails</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    `${name ? `${name}, ces` : "Ces"} ${n} offres sont arrivées ${near}.`,
    "",
    ...offers.flatMap((o, i) => [`${titles[i]}, ${o.company} (${CONTRACT_LABEL[o.contract_type]})`, urls[i], ""]),
    "Ta lettre pour chacune, prête en 1 clic. Premium à 3 € le premier mois, puis 9,99 €/mois. Tu arrêtes quand tu veux :",
    pay("monthly"),
    "",
    `Ou 3 mois à 6 €, puis 20 € tous les 3 mois : ${pay("quarterly")}`,
    `Ou à vie pour 32 € : ${pay("lifetime")}`,
    "Jusqu'au 31 décembre à minuit.",
    "",
    `Nouveau : tu as vu une offre sur Indeed ou ailleurs ? Colle son lien, on prépare ta candidature aussi : ${SITE_URL}/ajouter`,
    "",
    "Bonnes fêtes,",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir ces emails : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject, html, text };
}

type Db = ReturnType<typeof createAdminClient>;
type EventRow = { id: string; user_id: string; metadata?: Record<string, unknown> | null };

function eventsOf(db: Db, types: string[]): Promise<EventRow[]> {
  return fetchAllRowsByIdCursor<EventRow>((afterId, limit) => {
    let q = db.from("user_events").select("id, user_id, metadata").in("event_type", types);
    if (afterId) q = q.gt("id", afterId);
    return q.order("id").limit(limit) as never;
  });
}

export type Noel3Result =
  | { kind: "skipped"; reason: string; sent?: number; unsubscribed?: number }
  | { kind: "sent"; sent: number; total: number; left: number; excluded: Record<string, number>; failures: string[] };

/** Une passe du cron : la salve prévue à cette heure, sauf frein ou arrêt. Base illisible : erreur, rien ne part. */
export async function runNoel3(now: number = Date.now()): Promise<Noel3Result> {
  const early = planNoel3Salve(now, 0);
  if (early.kind === "skipped") return early;
  if (!extractEmailAddress(process.env.RESEND_FROM_EMAIL)) return { kind: "skipped", reason: "no_sender" };
  const db = createAdminClient();
  const { data: stop, error: stopError } = await db.from("user_events").select("id").eq("event_type", STOP_EVENT).limit(1);
  if (stopError) throw new Error(stopError.message);
  if (stop && stop.length > 0) return { kind: "skipped", reason: "arret_manuel" };

  const events = await eventsOf(db, [NOEL3_EVENT]);
  const received = new Set(events.map((e) => e.user_id));
  const sentTotal = events.filter((e) => !e.metadata?.test).length;
  const plan = planNoel3Salve(now, sentTotal);
  if (plan.kind === "skipped") return plan;

  const profiles = await fetchAllRowsByIdCursor<Noel3Profile>((afterId, limit) => {
    let q = db.from("profiles").select(`${PROFILE_COLUMNS}, birth_date`).is("school_stage", null);
    if (afterId) q = q.gt("id", afterId);
    return q.order("id").limit(limit) as never;
  });
  const unsubscribed = profiles.filter((p) => received.has(p.id) && p.notify_new_offers === false).length;
  if (noel3BrakeOn(sentTotal, unsubscribed)) {
    console.error("noel3: trop de désabonnements, envois arrêtés", { sentTotal, unsubscribed });
    return { kind: "skipped", reason: "frein_desabonnements", sent: sentTotal, unsubscribed };
  }
  const interested = new Set((await eventsOf(db, ["paywall_viewed", "checkout_opened"])).map((e) => e.user_id));
  // Pas deux emails commerciaux le même jour. Liste illisible : on n'envoie rien.
  const { data: lately, error: latelyError } = await db.from("user_events").select("user_id").in("event_type", [PROMO20_EVENT, CHECKOUT_DAILY_EVENT, PAYMENT_REFUSED_EVENT]).gte("created_at", new Date(now - DAY_MS).toISOString()).limit(1000);
  if (latelyError || !lately) throw new Error(latelyError?.message ?? "emails récents illisibles");
  const recent = new Set(lately.map((e) => e.user_id as string));
  const excluded: Record<string, number> = {};
  const eligible: CampaignProfile[] = [];
  for (const p of profiles) {
    const reason = noel3Exclusion(p, { received, interested, recent }, now);
    if (reason) excluded[reason] = (excluded[reason] ?? 0) + 1;
    else eligible.push(p);
  }
  // Ceux qui ont déjà vu les prix d'abord, puis les plus récemment actifs.
  eligible.sort((a, b) => Number(interested.has(b.id)) - Number(interested.has(a.id)) || (b.last_active_at ?? "").localeCompare(a.last_active_at ?? ""));

  const failures: string[] = [];
  let count = 0;
  const batch = eligible.slice(0, plan.size);
  // Catalogue illisible : l'email d'origine part quand même.
  const catalog =
    now >= NOEL3_OFFERS_FROM
      ? await loadCatalog(db as never).catch((e) => {
          console.error("noel3: catalogue illisible", e instanceof Error ? e.message : e);
          return null;
        })
      : null;
  // Une maquette sur trois à tour de rôle : 1000 envois chacune.
  const designs = isNoel3Evening(now) ? new Map(batch.map((p, i) => [p.id, EVENING_DESIGNS[(sentTotal + i) % EVENING_DESIGNS.length]])) : null;
  for (let i = 0; i < batch.length; i += 100) {
    const r = await sendChunk(db, batch.slice(i, i + 100), now, {}, catalog, designs);
    count += r.sent;
    failures.push(...r.failures);
    if (r.fatal) break;
  }
  return { kind: "sent", sent: count, total: sentTotal + count, left: eligible.length - count, excluded, failures };
}

// Chaque compte est noté AVANT l'envoi (c'est ce qui ouvre ses prix de Noël), dé-noté si Resend refuse.
async function sendChunk(db: Db, chunk: CampaignProfile[], now: number, metadata: Record<string, unknown>, catalog: Catalog | null = null, designs: Map<string, EveningDesign> | null = null): Promise<{ sent: number; failures: string[]; fatal: boolean }> {
  const picks = new Map(chunk.map((p) => [p.id, catalog ? noel3Offers(catalog, p, now) : null]));
  const mailFor = (p: CampaignProfile) => {
    const design = designs?.get(p.id);
    if (design) return renderEveningEmail(design, p, now);
    const offers = picks.get(p.id);
    return offers ? renderNoel3OffersEmail(p, offers, now) : renderNoel3Email(p, now);
  };
  const { data: reserved, error: reserveError } = await db
    .from("user_events")
    .insert(chunk.map((p) => ({ user_id: p.id, event_type: NOEL3_EVENT, metadata: { ...metadata, version: designs?.get(p.id) ?? (picks.get(p.id) ? "offres" : "prix") } })))
    .select("id, user_id");
  if (reserveError || !reserved) return { sent: 0, failures: [`Base indisponible, rien envoyé : ${reserveError?.message ?? "réponse vide"}`], fatal: true };
  const rowOf = new Map(reserved.map((r) => [r.user_id as string, r.id as string]));
  const release = async (users: string[]) => {
    const rows = users.map((u) => rowOf.get(u)).filter((x): x is string => Boolean(x));
    if (rows.length === 0) return;
    const { error } = await db.from("user_events").delete().in("id", rows);
    if (error) console.error("noel3: dé-notage en échec", error.message);
  };
  const from = fromWithName("Nathan de Stageio");
  const { data, error } = await getResendClient().batch.send(
    chunk.map((p) => ({ from, to: p.email as string, ...mailFor(p), headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: metadata.test ? `${TAG}_test` : TAG }] })),
    { batchValidation: "permissive", idempotencyKey: `${TAG}-${Math.floor(now / 600_000)}-${metadata.test_key ?? ""}-${chunk[0].id}-${chunk[chunk.length - 1].id}` },
  );
  if (error || !data) {
    await release(chunk.map((p) => p.id));
    console.error("noel3: Resend a refusé le lot", error?.message);
    return { sent: 0, failures: [error?.message ?? "réponse vide de Resend"], fatal: true };
  }
  const rejected = (data.errors ?? []).map((e) => chunk[e.index]).filter(Boolean);
  await release(rejected.map((p) => p.id));
  return { sent: chunk.length - rejected.length, failures: (data.errors ?? []).map((e) => e.message), fatal: false };
}

// Le vrai email, avant 8 h, au compte gratuit de Nathan et à aucun autre. Une seule fois.
export const NOEL3_TEST = { userId: "b8b50c0f-1ca6-483a-bf60-ec517500429f", key: "noel3-test-1", until: Date.parse("2026-12-24T07:00:00Z") } as const;

export async function sendNoel3Test(now: number = Date.now()): Promise<"expire" | "deja_envoye" | "envoye" | "echec"> {
  if (now >= NOEL3_TEST.until) return "expire";
  const db = createAdminClient();
  const { data: done, error } = await db.from("user_events").select("id").eq("user_id", NOEL3_TEST.userId).eq("event_type", NOEL3_EVENT).limit(1);
  if (error || !done) return "echec";
  if (done.length > 0) return "deja_envoye";
  const { data } = await db.from("profiles").select(PROFILE_COLUMNS).eq("id", NOEL3_TEST.userId).maybeSingle();
  const profile = data as unknown as CampaignProfile | null;
  if (!profile?.email) return "echec";
  const r = await sendChunk(db, [profile], now, { test: true, test_key: NOEL3_TEST.key });
  if (r.sent !== 1) console.error("noel3 test: échec", r.failures.join(" ; "));
  return r.sent === 1 ? "envoye" : "echec";
}

// Les trois maquettes du soir, à Nathan et à personne d'autre (24/12 : « envoie-moi
// les 3 emails en test »). Une seule fois : l'événement est posé avant l'envoi.
const EVENING_TEST_EVENT = "email_noel3_soir_test";

export async function sendEveningTest(now: number = Date.now()): Promise<"expire" | "deja_envoye" | "envoye" | "echec"> {
  if (now >= NOEL3_EVENING.until) return "expire";
  const db = createAdminClient();
  const { data: done, error } = await db.from("user_events").select("id").eq("user_id", NOEL3_TEST.userId).eq("event_type", EVENING_TEST_EVENT).limit(1);
  if (error || !done) return "echec";
  if (done.length > 0) return "deja_envoye";
  const { data } = await db.from("profiles").select(PROFILE_COLUMNS).eq("id", NOEL3_TEST.userId).maybeSingle();
  const profile = data as unknown as CampaignProfile | null;
  if (!profile?.email) return "echec";
  const { error: noteError } = await db.from("user_events").insert({ user_id: profile.id, event_type: EVENING_TEST_EVENT, metadata: { test: true } });
  if (noteError) return "echec";
  const { error: sendError } = await getResendClient().batch.send(
    EVENING_DESIGNS.map((d) => ({ from: fromWithName("Nathan de Stageio"), to: profile.email as string, ...renderEveningEmail(d, profile, now), headers: unsubscribeHeaders(profile.id), tags: [{ name: "campaign", value: `${TAG}_test` }] })),
    { idempotencyKey: `${TAG}-soir-test-1` },
  );
  if (sendError) console.error("noel3 test du soir: échec", sendError.message);
  return sendError ? "echec" : "envoye";
}
