import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";
import { getResendClient } from "@/lib/resend/client";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { formatParis } from "@/lib/premium/guaranteeTerms";
import { PROFILE_COLUMNS, baseExclusion, escapeHtml, firstName, type CampaignProfile, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { campaignSender } from "@/lib/campaigns/sendBatch";
import { parisHour } from "@/lib/campaigns/promo20";
import { PROMO50_EVENT, PROMO50_HOURS } from "@/lib/campaigns/serieEvents";
import { PREMIUM_BENEFITS } from "@/lib/premium/goOffer";
import { centsText, discountedCents } from "@/lib/pricing/discount";
import { euroAmount, planPricesFor, salePriceGroup } from "@/lib/pricing/plans";

// Campagne « retour du site » (21/12, Nathan) : -50 % sur le premier paiement,
// 24 h à partir de l'email reçu par chaque compte. Mêmes protections que les
// autres campagnes (base : désabonnés, premium et payeurs, admins, comptes
// récents exclus ; élèves en stage scolaire exclus). Salves horaires, 9 h à
// 20 h (Paris). Le coupon Stripe (couponId) est appliqué par startCheckout.
export const PROMO50 = {
  code: "RETOUR50",
  // Coupon Stripe valable sur l'abonnement ET l'accès à vie (l'ancien, RETOUR50, ne couvrait que l'abonnement). Affiché RETOUR50.
  couponId: "RETOUR50_3OFFRES",
  percent: 50,
  hours: PROMO50_HOURS,
  event: PROMO50_EVENT,
  tag: "promo50_2026_12_21",
  salve: 1000,
  gapMs: 50 * 60_000,
  start: Date.parse("2026-12-21T12:00:00Z"),
  // 23/12 à 20 h (Paris) : le coupon Stripe s'éteint le 24/12 à 20 h, le
  // dernier compte servi garde ainsi ses 24 h promises.
  end: Date.parse("2026-12-23T19:00:00Z"),
  utm: "utm_source=email&utm_medium=relance&utm_campaign=promo50-1221",
} as const;

const HOUR_MS = 3_600_000;

// true : envois automatiques et rappels en pause (le test de /admin/relance marche quand même). Relancés le 22/12, nouvel email validé par Nathan.
export const PROMO50_PAUSED: boolean = false;

export type Promo50Plan = { kind: "skipped"; reason: "en_pause" | "avant_debut" | "terminee" | "hors_horaires" | "deja_parti" } | { kind: "run"; size: number };

export function planPromo50Salve(now: number, sentRecently: number, paused: boolean = PROMO50_PAUSED): Promo50Plan {
  if (paused) return { kind: "skipped", reason: "en_pause" };
  if (now < PROMO50.start) return { kind: "skipped", reason: "avant_debut" };
  if (now >= PROMO50.end) return { kind: "skipped", reason: "terminee" };
  const h = parisHour(now);
  if (h < 9 || h >= 20) return { kind: "skipped", reason: "hors_horaires" };
  const size = PROMO50.salve - Math.max(0, sentRecently);
  return size > 0 ? { kind: "run", size } : { kind: "skipped", reason: "deja_parti" };
}

// Test d'objet (21/12) sur les salves restantes : A = objet d'origine, B = objet plus personnel.
// La variante est enregistrée dans l'évènement (metadata.subject) pour comparer les résultats.
export function promo50VariantOf(userId: string): "A" | "B" {
  return parseInt(userId.replace(/-/g, "").slice(-2), 16) % 2 === 0 ? "A" : "B";
}
export function promo50SubjectFor(userId: string): string {
  return promo50VariantOf(userId) === "A"
    ? `Stageio est de retour : -${PROMO50.percent} % pendant ${PROMO50.hours} h`
    : "Ta recherche d'alternance ou de stage : une offre pour toi";
}

export type Promo50Offer = { plan: "monthly" | "quarterly" | "lifetime"; title: string; first: string; then: string; detail: string; note: string };

/** Les 3 formules à -50 % pour ce compte (groupe du test de prix) : premier paiement remisé (first), prix de bienvenue ensuite (then). */
export function promo50OffersFor(userId: string): Promo50Offer[] {
  const prices = planPricesFor(salePriceGroup(userId));
  const half = (price: string) => centsText(discountedCents(Math.round(euroAmount(price) * 100), PROMO50.percent));
  const { monthly, quarterly, lifetime } = prices;
  return [
    { plan: "monthly", title: "1 mois", first: half(monthly.welcome), then: monthly.welcome, detail: `le premier mois, puis ${monthly.welcome} / mois.`, note: "Sans engagement." },
    { plan: "quarterly", title: "3 mois", first: half(quarterly.welcome), then: quarterly.welcome, detail: `les 3 premiers mois, puis ${quarterly.welcome} tous les 3 mois.`, note: "Sans engagement." },
    { plan: "lifetime", title: "Accès à vie", first: half(lifetime.welcome), then: lifetime.welcome, detail: `au lieu de ${lifetime.welcome}.`, note: "Un seul paiement, aucun abonnement." },
  ];
}

// Une carte par formule (tableaux et styles en ligne : Gmail, Outlook, mobile ; mso : Outlook sur Windows). auto=1 : le bouton ouvre Stripe, code appliqué.
function offerCardsHtml(userId: string, utm: string, now: number): string {
  return promo50OffersFor(userId)
    .map((o) => {
      const link = escapeHtml(goLink(userId, o.plan, `${utm}&auto=1`, now));
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="border:1px solid #d5e5dc;border-radius:16px;border-collapse:separate;background:#ffffff"><tr><td style="padding:20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:17px;font-weight:bold;color:#12211a">${o.title}</td>
<td align="right"><span style="display:inline-block;background:#e3f5ea;color:#0c7a44;border-radius:20px;padding:4px 10px;font-size:13px;font-weight:bold">-${PROMO50.percent} %</span></td>
</tr></table>
<div style="font-size:36px;font-weight:bold;line-height:1.15;color:#12211a;margin:8px 0 2px">${o.first}</div>
<div style="font-size:14px;line-height:1.45;color:#55645c;margin:0 0 16px">${o.detail}<br>${o.note}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr><td align="center" bgcolor="#0c7a44" style="background:#0c7a44;border-radius:12px;mso-padding-alt:15px 12px"><a href="${link}" style="display:block;color:#ffffff;text-decoration:none;text-align:center;padding:15px 12px;font-size:16px;font-weight:bold">Payer ${o.first}</a></td></tr></table>
</td></tr></table>
<div style="height:14px;line-height:14px;font-size:14px">&nbsp;</div>`;
    })
    .join("\n");
}

function offerLinesText(userId: string, utm: string, now: number): string[] {
  return promo50OffersFor(userId).flatMap((o) => [`${o.title} : ${o.first} ${o.detail} ${o.note}`, goLink(userId, o.plan, `${utm}&auto=1`, now), ""]);
}

function emailHtml(o: { title: string; subtitle: string; greeting: string; intro: string; cards: string; unsubscribeUrl: string }): string {
  return `<div style="background:#f2f6f4;padding:20px 10px;font-family:Arial,Helvetica,sans-serif;color:#12211a">
<!--[if mso]><table role="presentation" width="520" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto">
<tr><td style="padding:4px 4px 14px;font-size:20px;font-weight:bold;color:#0c7a44">Stageio</td></tr>
<tr><td bgcolor="#0c7a44" style="background:#0c7a44;border-radius:18px;padding:30px 20px;text-align:center;color:#ffffff">
<div style="font-size:30px;font-weight:bold;line-height:1.2">${o.title}</div>
<div style="font-size:15px;line-height:1.5;margin-top:10px">${escapeHtml(o.subtitle)}</div>
</td></tr>
<tr><td style="padding:22px 4px 18px;font-size:15px;line-height:1.55">
<p style="margin:0 0 10px">${escapeHtml(o.greeting)}</p>
<p style="margin:0">${escapeHtml(o.intro)}</p>
</td></tr>
<tr><td>${o.cards}</td></tr>
<tr><td style="padding:10px 4px 4px;font-size:15px;line-height:1.5">
<p style="margin:0 0 8px;font-weight:bold">Compris dans les 3 offres :</p>
${PREMIUM_BENEFITS.map((b) => `<p style="margin:0 0 6px"><span style="color:#0c7a44;font-weight:bold">&#10003;</span>&nbsp; ${escapeHtml(b)}</p>`).join("\n")}
<p style="margin:18px 0 0">Nathan, de Stageio</p>
</td></tr>
<tr><td style="padding:22px 4px 6px;font-size:12px;line-height:1.5;color:#55645c">Paiement sécurisé par Stripe. Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${escapeHtml(o.unsubscribeUrl)}" style="color:#55645c">Ne plus recevoir d'emails de Stageio</a>.</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</div>`;
}

export function renderPromo50Email(p: CampaignProfile, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const greeting = name ? `Salut ${name},` : "Salut,";
  const deadline = formatParis(new Date(now + PROMO50.hours * HOUR_MS));
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const subject = promo50SubjectFor(p.id);
  const intro = "Stageio est de nouveau en ligne après une coupure technique de quelques jours. Pour nous faire pardonner, choisis ton offre : la réduction est déjà appliquée sur la page de paiement.";
  const html = emailHtml({
    title: `-${PROMO50.percent}&nbsp;% sur Stageio Premium`,
    subtitle: `Jusqu'au ${deadline}`,
    greeting,
    intro,
    cards: offerCardsHtml(p.id, PROMO50.utm, now),
    unsubscribeUrl,
  });
  const text = [
    greeting,
    "",
    intro,
    `-${PROMO50.percent} % jusqu'au ${deadline}.`,
    "",
    ...offerLinesText(p.id, PROMO50.utm, now),
    "Compris dans les 3 offres :",
    ...PREMIUM_BENEFITS.map((b) => `- ${b}`),
    "",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir d'emails de Stageio : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject, html, text };
}

export type Promo50Result =
  | { kind: "skipped"; reason: "no_sender" | "base_illisible" }
  | { kind: "sent"; sent: number; left: number; excluded: Record<string, number>; failures: string[] };

export async function sendPromo50Batch(size: number, now: number = Date.now()): Promise<Promo50Result> {
  const from = campaignSender();
  if (!from) return { kind: "skipped", reason: "no_sender" };
  const db = createAdminClient();
  let eligible: CampaignProfile[];
  const excluded: Record<string, number> = {};
  try {
    const already = await fetchAllRowsByIdCursor<{ id: string; user_id: string }>((afterId, limit) => {
      let q = db.from("user_events").select("id, user_id").eq("event_type", PROMO50.event);
      if (afterId) q = q.gt("id", afterId);
      return q.order("id").limit(limit);
    });
    const sent = new Set(already.map((r) => r.user_id));
    const profiles = await fetchAllRowsByIdCursor<CampaignProfile>((afterId, limit) => {
      let q = db.from("profiles").select(PROFILE_COLUMNS).is("school_stage", null);
      if (afterId) q = q.gt("id", afterId);
      return q.order("id").limit(limit) as never;
    });
    eligible = [];
    for (const p of profiles) {
      const reason = baseExclusion(p, sent, now);
      if (reason) excluded[reason] = (excluded[reason] ?? 0) + 1;
      else eligible.push(p);
    }
  } catch (e) {
    console.error("promo50: base illisible, rien envoyé", e instanceof Error ? e.message : e);
    return { kind: "skipped", reason: "base_illisible" };
  }
  const toSend = eligible.slice(0, size);
  const resend = getResendClient();
  let count = 0;
  const failures: string[] = [];
  for (let i = 0; i < toSend.length; i += 100) {
    const chunk = toSend.slice(i, i + 100);
    // Chaque compte est noté AVANT l'envoi (c'est ce qui lance ses 24 h), dé-noté si Resend refuse.
    const { data: reserved, error: reserveError } = await db
      .from("user_events")
      .insert(chunk.map((p) => ({ user_id: p.id, event_type: PROMO50.event, metadata: { subject: promo50VariantOf(p.id) } })))
      .select("id, user_id");
    if (reserveError || !reserved) {
      failures.push(`Base indisponible, rien envoyé : ${reserveError?.message ?? "réponse vide"}`);
      break;
    }
    const reservedIdByUser = new Map(reserved.map((r) => [r.user_id, r.id]));
    const release = async (userIds: string[]) => {
      const rows = userIds.map((u) => reservedIdByUser.get(u)).filter((id): id is string => Boolean(id));
      if (rows.length === 0) return;
      const { error } = await db.from("user_events").delete().in("id", rows);
      if (error) console.error("promo50: dé-notage en échec", error.message);
    };
    const payload = chunk.map((p) => {
      const email = renderPromo50Email(p, now);
      return { from, to: p.email as string, subject: email.subject, html: email.html, text: email.text, headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: PROMO50.tag }] };
    });
    const { data, error } = await resend.batch.send(payload, {
      batchValidation: "permissive",
      idempotencyKey: `${PROMO50.tag}-${Math.floor(now / 3_600_000)}-${from.replace(/\W/g, "")}-${chunk[0].id}-${chunk[chunk.length - 1].id}`,
    });
    if (error || !data) {
      await release(chunk.map((p) => p.id));
      failures.push(error?.message ?? "réponse vide de Resend");
      console.error("promo50: Resend a refusé le lot", error?.message);
      break;
    }
    const rejected = (data.errors ?? []).map((e) => chunk[e.index]).filter(Boolean);
    await release(rejected.map((p) => p.id));
    for (const e of data.errors ?? []) failures.push(`${chunk[e.index]?.email}: ${e.message}`);
    count += chunk.length - rejected.length;
  }
  return { kind: "sent", sent: count, left: Math.max(0, eligible.length - count), excluded, failures };
}

/**
 * Test depuis /admin/relance : le vrai email, avec de vrais liens, au compte
 * Stageio de cette adresse. Ses 24 h de -50 % s'ouvrent pour de vrai (sinon
 * Stripe n'appliquerait pas le code), donc seulement pour un compte existant.
 */
export async function sendPromo50Test(to: string, now: number = Date.now()): Promise<{ ok: true } | { ok: false; reason: string }> {
  const from = campaignSender();
  if (!from) return { ok: false, reason: "RESEND_FROM_EMAIL manquant dans Vercel : rien envoyé." };
  const db = createAdminClient();
  const { data, error } = await db.from("profiles").select(PROFILE_COLUMNS).eq("email", to.toLowerCase()).limit(1).maybeSingle();
  if (error) return { ok: false, reason: "Base illisible, rien envoyé." };
  const profile = data as unknown as CampaignProfile | null;
  if (!profile) return { ok: false, reason: `Aucun compte Stageio avec l'adresse ${to} : inscris-toi d'abord avec elle.` };
  if (["active", "trialing", "lifetime", "comp"].includes(profile.subscription_status ?? "")) {
    return { ok: false, reason: "Ce compte a déjà Premium : le paiement ne s'ouvrirait pas. Prends un compte gratuit." };
  }
  return sendPromo50TestTo(profile, from, now, { test: true });
}

// Réserve (c'est ce qui ouvre les 24 h), envoie, et retire la réservation si Resend refuse.
async function sendPromo50TestTo(
  profile: CampaignProfile,
  from: string,
  now: number,
  metadata: Record<string, unknown>,
  idempotencyKey?: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const db = createAdminClient();
  const { data: opened, error: openError } = await db
    .from("user_events")
    .insert({ user_id: profile.id, event_type: PROMO50.event, metadata })
    .select("id")
    .single();
  if (openError || !opened) return { ok: false, reason: "Base indisponible, rien envoyé." };
  const email = renderPromo50Email(profile, now);
  const { error: sendError } = await getResendClient().emails.send(
    {
      from,
      to: profile.email as string,
      subject: `[TEST] ${email.subject}`,
      html: email.html,
      text: email.text,
      headers: unsubscribeHeaders(profile.id),
      tags: [{ name: "campaign", value: `${PROMO50.tag}_test` }],
    },
    idempotencyKey ? { idempotencyKey } : undefined,
  );
  if (sendError) {
    const { error: releaseError } = await db.from("user_events").delete().eq("id", opened.id);
    if (releaseError) console.error("promo50 test: réservation non retirée", releaseError.message);
    return { ok: false, reason: `Resend a refusé le test : ${sendError.message}` };
  }
  return { ok: true };
}

// Test unique demandé par Nathan (22/12) : un seul email, au compte de test
// ci-dessous et à aucun autre, envoyé par le cron même pendant la pause.
// Ignoré après `until` ; plus rien ne part une fois la clé notée.
export const PROMO50_ONE_SHOT_TEST = {
  userId: "d868b9dd-71f8-4fda-ade4-2013d614265e",
  key: "promo50-test-2026-12-22-1",
  until: Date.parse("2026-12-22T12:00:00Z"),
} as const;

export type Promo50OneShotResult = "expire" | "deja_envoye" | "base_illisible" | "envoi_impossible" | "envoye";

export async function sendPromo50OneShotTest(now: number = Date.now()): Promise<Promo50OneShotResult> {
  const { userId, key, until } = PROMO50_ONE_SHOT_TEST;
  if (now >= until) return "expire";
  const from = campaignSender();
  if (!from) return "envoi_impossible";
  const db = createAdminClient();
  const { data: done, error: doneError } = await db
    .from("user_events")
    .select("id")
    .eq("user_id", userId)
    .eq("event_type", PROMO50.event)
    .contains("metadata", { test_key: key })
    .limit(1);
  if (doneError || !done) return "base_illisible";
  if (done.length > 0) return "deja_envoye";
  const { data, error } = await db.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
  if (error) return "base_illisible";
  const profile = data as unknown as CampaignProfile | null;
  if (!profile?.email || ["active", "trialing", "lifetime", "comp"].includes(profile.subscription_status ?? "")) return "envoi_impossible";
  // Deux passages en même temps : même clé Resend, donc un seul email.
  const result = await sendPromo50TestTo(profile, from, now, { test: true, test_key: key }, key);
  if (!result.ok) console.error("promo50 test unique: échec", result.reason);
  return result.ok ? "envoye" : "envoi_impossible";
}

/** Fin du code RETOUR50 de ce compte (email reçu il y a moins de 24 h), sinon null. */
export async function promo50DeadlineFor(userId: string, now: number = Date.now()): Promise<number | null> {
  const { data } = await createAdminClient()
    .from("user_events")
    .select("created_at")
    .eq("user_id", userId)
    .eq("event_type", PROMO50.event)
    .gte("created_at", new Date(now - PROMO50.hours * HOUR_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  const at = data?.[0]?.created_at;
  const t = at ? Date.parse(at) : NaN;
  return Number.isFinite(t) && t <= now && now < t + PROMO50.hours * HOUR_MS ? t + PROMO50.hours * HOUR_MS : null;
}

// Rappel « dernières heures » (21/12) : aux comptes qui ont reçu RETOUR50 il y a 12 h à 22 h et n'ont
// toujours pas payé, une seule fois, de 9 h à 20 h (Paris). Mêmes exclusions que l'envoi principal.
const REMINDER_EVENT = "email_promo50_rappel_2026_12";
const REMINDER_TAG = "promo50_rappel_2026_12_21";

export function renderPromo50Reminder(p: CampaignProfile, deadlineAt: number): RenderedEmail {
  const name = firstName(p.full_name);
  const greeting = name ? `Salut ${name},` : "Salut,";
  const deadline = formatParis(new Date(deadlineAt));
  const utm = PROMO50.utm.replace("promo50-1221", "promo50-rappel-1221");
  const now = Date.now();
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const subject = `Dernières heures : -${PROMO50.percent} % sur Stageio`;
  const intro = "Ta réduction se termine bientôt. Choisis ton offre : elle est déjà appliquée sur la page de paiement.";
  const html = emailHtml({
    title: `Dernières heures :<br>-${PROMO50.percent}&nbsp;%`,
    subtitle: `Jusqu'au ${deadline}`,
    greeting,
    intro,
    cards: offerCardsHtml(p.id, utm, now),
    unsubscribeUrl,
  });
  const text = [
    greeting,
    "",
    intro,
    `-${PROMO50.percent} % jusqu'au ${deadline}.`,
    "",
    ...offerLinesText(p.id, utm, now),
    "Compris dans les 3 offres :",
    ...PREMIUM_BENEFITS.map((b) => `- ${b}`),
    "",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir d'emails de Stageio : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject, html, text };
}

export async function sendPromo50Reminders(now: number = Date.now()): Promise<{ sent: number; failures: string[]; skipped?: string }> {
  if (PROMO50_PAUSED) return { sent: 0, failures: [], skipped: "en_pause" };
  const h = parisHour(now);
  if (now < PROMO50.start + 12 * HOUR_MS || now >= PROMO50.end + PROMO50.hours * HOUR_MS || h < 9 || h >= 20) return { sent: 0, failures: [], skipped: "hors_fenetre" };
  const from = campaignSender();
  if (!from) return { sent: 0, failures: [], skipped: "no_sender" };
  const db = createAdminClient();
  const failures: string[] = [];
  try {
    const lo = new Date(now - 22 * HOUR_MS).toISOString();
    const hi = new Date(now - 12 * HOUR_MS).toISOString();
    const received = await fetchAllRowsByIdCursor<{ id: string; user_id: string; created_at: string }>((afterId, limit) => {
      let q = db.from("user_events").select("id, user_id, created_at").eq("event_type", PROMO50.event).gte("created_at", lo).lte("created_at", hi);
      if (afterId) q = q.gt("id", afterId);
      return q.order("id").limit(limit);
    });
    if (received.length === 0) return { sent: 0, failures };
    const done = new Set<string>();
    const ids = received.map((r) => r.user_id);
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await db.from("user_events").select("user_id").eq("event_type", REMINDER_EVENT).in("user_id", ids.slice(i, i + 200));
      // Sans cette liste, un compte pourrait recevoir le rappel deux fois : rien ne part.
      if (error) throw new Error(error.message);
      for (const r of data ?? []) done.add(r.user_id as string);
    }
    const at = new Map(received.map((r) => [r.user_id, Date.parse(r.created_at)]));
    const todo: CampaignProfile[] = [];
    for (let i = 0; i < ids.length && todo.length < PROMO50.salve; i += 200) {
      const { data } = await db.from("profiles").select(PROFILE_COLUMNS).in("id", ids.slice(i, i + 200));
      for (const p of (data ?? []) as unknown as CampaignProfile[]) if (!baseExclusion(p, done, now)) todo.push(p);
    }
    const resend = getResendClient();
    let count = 0;
    for (let i = 0; i < Math.min(todo.length, PROMO50.salve); i += 100) {
      const chunk = todo.slice(i, i + 100);
      const { data: reserved, error: reserveError } = await db.from("user_events").insert(chunk.map((p) => ({ user_id: p.id, event_type: REMINDER_EVENT, metadata: {} }))).select("id, user_id");
      if (reserveError || !reserved) { failures.push(`Base indisponible : ${reserveError?.message ?? "vide"}`); break; }
      const rowByUser = new Map(reserved.map((r) => [r.user_id, r.id]));
      const release = async (users: string[]) => {
        const rows = users.map((u) => rowByUser.get(u)).filter((x): x is string => Boolean(x));
        if (rows.length) await db.from("user_events").delete().in("id", rows);
      };
      const payload = chunk.map((p) => {
        const e = renderPromo50Reminder(p, (at.get(p.id) ?? now) + PROMO50.hours * HOUR_MS);
        return { from, to: p.email as string, subject: e.subject, html: e.html, text: e.text, headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: REMINDER_TAG }] };
      });
      const { data, error } = await resend.batch.send(payload, {
        batchValidation: "permissive",
        idempotencyKey: `${REMINDER_TAG}-${Math.floor(now / HOUR_MS)}-${chunk[0].id}-${chunk[chunk.length - 1].id}`,
      });
      if (error || !data) { await release(chunk.map((p) => p.id)); failures.push(error?.message ?? "réponse vide"); console.error("promo50 rappel: Resend a refusé le lot", error?.message); break; }
      const rejected = (data.errors ?? []).map((e) => chunk[e.index]).filter(Boolean);
      await release(rejected.map((p) => p.id));
      for (const e of data.errors ?? []) failures.push(`${chunk[e.index]?.email}: ${e.message}`);
      count += chunk.length - rejected.length;
    }
    return { sent: count, failures };
  } catch (e) {
    console.error("promo50 rappel: erreur", e instanceof Error ? e.message : e);
    return { sent: 0, failures: [e instanceof Error ? e.message : "erreur"], skipped: "erreur" };
  }
}
