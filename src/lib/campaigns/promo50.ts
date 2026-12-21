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
import { euroAmount, planPricesFor, priceGroup } from "@/lib/pricing/plans";

// Campagne « retour du site » (21/12, Nathan) : -50 % sur le premier paiement,
// 24 h à partir de l'email reçu par chaque compte. Mêmes protections que les
// autres campagnes (base : désabonnés, premium et payeurs, admins, comptes
// récents exclus ; élèves en stage scolaire exclus). Salves horaires, 9 h à
// 20 h (Paris). Le coupon Stripe RETOUR50 est appliqué par startCheckout.
// STOP : l'utilisateur a retiré son accord. NE PAS pousser en production, arrêter et faire le rapport.
export const PROMO50 = {
  code: "RETOUR50",
  couponId: "RETOUR50",
  percent: 50,
  hours: PROMO50_HOURS,
  event: PROMO50_EVENT,
  tag: "promo50_2026_12_21",
  salve: 1000,
  gapMs: 50 * 60_000,
  start: Date.parse("2026-12-21T12:00:00Z"),
  // 22/12 à 20 h (Paris) : le coupon Stripe s'éteint le 23/12 à 20 h, le
  // dernier compte servi garde ainsi ses 24 h promises.
  end: Date.parse("2026-12-22T19:00:00Z"),
  utm: "utm_source=email&utm_medium=relance&utm_campaign=promo50-1221",
} as const;

const HOUR_MS = 3_600_000;

export type Promo50Plan = { kind: "skipped"; reason: "avant_debut" | "terminee" | "hors_horaires" | "deja_parti" } | { kind: "run"; size: number };

export function planPromo50Salve(now: number, sentRecently: number): Promo50Plan {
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

/** Prix du mensuel pour ce compte (groupe du test de prix) : premier mois remisé, puis prix de bienvenue. */
export function promo50PricesFor(userId: string): { first: string; then: string } {
  const then = planPricesFor(priceGroup(userId)).monthly.welcome;
  return { first: centsText(discountedCents(Math.round(euroAmount(then) * 100), PROMO50.percent)), then };
}

export function renderPromo50Email(p: CampaignProfile, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const greeting = name ? `Salut ${name},` : "Salut,";
  const deadline = formatParis(new Date(now + PROMO50.hours * HOUR_MS));
  const link = goLink(p.id, "monthly", `${PROMO50.utm}&auto=1`, now);
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const subject = promo50SubjectFor(p.id);
  const price = promo50PricesFor(p.id);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a;max-width:520px">
<p>${escapeHtml(greeting)}</p>
<p>Stageio est de nouveau en ligne après une coupure technique de quelques jours. Pour nous faire pardonner et fêter ça, voilà une offre.</p>
<div style="margin:18px 0 8px;padding:26px 16px;border-radius:16px;background:#0c7a44;text-align:center;color:#ffffff">
<div style="font-size:15px;font-weight:bold">Stageio Premium, ton premier mois à</div>
<div style="font-size:44px;font-weight:900;margin:8px 0;line-height:1.1">${price.first}</div>
<div style="font-size:15px;font-weight:bold">puis ${price.then} / mois, sans engagement</div>
<div style="font-size:13px;opacity:.9;margin-top:8px">Code ${PROMO50.code} (-${PROMO50.percent} %) appliqué tout seul, jusqu'au ${escapeHtml(deadline)}.</div>
</div>
<p style="margin:16px 0 4px"><strong>Ce que tu débloques :</strong></p>
<ul style="padding-left:18px;margin:0 0 16px">${PREMIUM_BENEFITS.map((b) => `<li style="margin:0 0 4px">${escapeHtml(b)}</li>`).join("")}</ul>
<p style="margin:14px 0 22px;text-align:center"><a href="${link}" style="background:#ffffff;color:#0c7a44;border:3px solid #0c7a44;text-decoration:none;padding:14px 26px;border-radius:12px;font-weight:900;font-size:16px;display:inline-block">VOIR MON OFFRE À ${price.first}</a></p>
<p>Nathan, de Stageio</p>
<p style="font-size:12px;color:#888;margin-top:28px">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${unsubscribeUrl}" style="color:#888">Ne plus recevoir d'emails de Stageio</a>.</p>
</div>`;
  const text = [
    greeting,
    "",
    "Stageio est de nouveau en ligne après une coupure technique de quelques jours. Pour nous faire pardonner et fêter ça, voilà une offre.",
    "",
    `Stageio Premium, ton premier mois à ${price.first}, puis ${price.then} / mois, sans engagement.`,
    `Code ${PROMO50.code} (-${PROMO50.percent} %) appliqué tout seul, jusqu'au ${deadline}.`,
    "",
    "Ce que tu débloques :",
    ...PREMIUM_BENEFITS.map((b) => `- ${b}`),
    "",
    `Voir mon offre à ${price.first} : ${link}`,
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
  const link = goLink(p.id, "monthly", `${PROMO50.utm.replace("promo50-1221", "promo50-rappel-1221")}&auto=1`, Date.now());
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const subject = `Dernières heures : -${PROMO50.percent} % sur Stageio`;
  const price = promo50PricesFor(p.id);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a;max-width:520px">
<p>${escapeHtml(greeting)}</p>
<p>Ton premier mois de Stageio Premium à <b>${price.first}</b> (puis ${price.then} / mois, sans engagement) se termine le ${escapeHtml(deadline)}. Le code ${PROMO50.code} s'applique tout seul.</p>
<ul style="padding-left:18px;margin:0 0 16px">${PREMIUM_BENEFITS.map((b) => `<li style="margin:0 0 4px">${escapeHtml(b)}</li>`).join("")}</ul>
<p style="margin:14px 0 22px;text-align:center"><a href="${link}" style="background:#ffffff;color:#0c7a44;border:3px solid #0c7a44;text-decoration:none;padding:14px 26px;border-radius:12px;font-weight:900;font-size:16px;display:inline-block">UTILISER MES -${PROMO50.percent} %</a></p>
<p>Nathan, de Stageio</p>
<p style="font-size:12px;color:#888;margin-top:28px">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${unsubscribeUrl}" style="color:#888">Ne plus recevoir d'emails de Stageio</a>.</p>
</div>`;
  const text = [
    greeting,
    "",
    `Ton premier mois de Stageio Premium à ${price.first} (puis ${price.then} / mois, sans engagement) se termine le ${deadline}. Le code ${PROMO50.code} s'applique tout seul.`,
    ...PREMIUM_BENEFITS.map((b) => `- ${b}`),
    `UTILISER MES -${PROMO50.percent} % : ${link}`,
    "",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir d'emails de Stageio : ${unsubscribeUrl}`,
  ].join("\n");
  return { subject, html, text };
}

export async function sendPromo50Reminders(now: number = Date.now()): Promise<{ sent: number; failures: string[]; skipped?: string }> {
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
      const { data } = await db.from("user_events").select("user_id").eq("event_type", REMINDER_EVENT).in("user_id", ids.slice(i, i + 200));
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
