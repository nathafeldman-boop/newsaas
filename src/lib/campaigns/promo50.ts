import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";
import { getResendClient } from "@/lib/resend/client";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { formatParis } from "@/lib/premium/guaranteeTerms";
import { PROFILE_COLUMNS, baseExclusion, escapeHtml, firstName, type CampaignProfile, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { campaignSender } from "@/lib/campaigns/sendBatch";
import { parisHour } from "@/lib/campaigns/promo20";

// Campagne « retour du site » (21/12, Nathan) : -50 % sur le premier paiement,
// 24 h à partir de l'email reçu par chaque compte. Mêmes protections que les
// autres campagnes (base : désabonnés, premium et payeurs, admins, comptes
// récents exclus ; élèves en stage scolaire exclus). Salves horaires, 9 h à
// 20 h (Paris). Le coupon Stripe RETOUR50 est appliqué par startCheckout.
export const PROMO50 = {
  code: "RETOUR50",
  couponId: "RETOUR50",
  percent: 50,
  hours: 24,
  event: "email_promo50_2026_12",
  tag: "promo50_2026_12_21",
  salve: 1000,
  gapMs: 50 * 60_000,
  start: Date.parse("2026-12-21T12:00:00Z"),
  end: Date.parse("2026-12-23T19:00:00Z"),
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

export function renderPromo50Email(p: CampaignProfile, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const greeting = name ? `Salut ${name},` : "Salut,";
  const deadline = formatParis(new Date(now + PROMO50.hours * HOUR_MS));
  const link = goLink(p.id, "monthly", `${PROMO50.utm}&auto=1`, now);
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const subject = `Stageio est de retour : -${PROMO50.percent} % pendant ${PROMO50.hours} h`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a;max-width:520px">
<p>${escapeHtml(greeting)}</p>
<p>Stageio est de nouveau en ligne après une coupure technique de quelques jours. Pour nous faire pardonner et fêter ça, voilà une offre.</p>
<div style="margin:18px 0 8px;padding:26px 16px;border-radius:16px;background:#0c7a44;text-align:center;color:#ffffff">
<div style="font-size:15px;font-weight:bold">-${PROMO50.percent} % sur ton premier paiement</div>
<div style="font-size:44px;font-weight:900;letter-spacing:4px;margin:8px 0;line-height:1.1">${PROMO50.code}</div>
<div style="font-size:13px;opacity:.9">Appliqué tout seul au paiement. Valable jusqu'au ${escapeHtml(deadline)}, puis il disparaît.</div>
</div>
<p style="margin:14px 0 22px;text-align:center"><a href="${link}" style="background:#ffffff;color:#0c7a44;border:3px solid #0c7a44;text-decoration:none;padding:14px 26px;border-radius:12px;font-weight:900;font-size:16px;display:inline-block">PROFITER DE MES -${PROMO50.percent} %</a></p>
<p>Nathan, de Stageio</p>
<p style="font-size:12px;color:#888;margin-top:28px">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${unsubscribeUrl}" style="color:#888">Ne plus recevoir d'emails de Stageio</a>.</p>
</div>`;
  const text = [
    greeting,
    "",
    "Stageio est de nouveau en ligne après une coupure technique de quelques jours. Pour nous faire pardonner et fêter ça, voilà une offre.",
    "",
    `-${PROMO50.percent} % sur ton premier paiement : code ${PROMO50.code}`,
    `Appliqué tout seul au paiement. Valable jusqu'au ${deadline}, puis il disparaît.`,
    `PROFITER DE MES -${PROMO50.percent} % : ${link}`,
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
      .insert(chunk.map((p) => ({ user_id: p.id, event_type: PROMO50.event, metadata: {} })))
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
