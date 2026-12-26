import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRowsByIdCursor } from "@/lib/supabase/public";
import { getResendClient } from "@/lib/resend/client";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { formatParis } from "@/lib/premium/guaranteeTerms";
import { exitOfferVariant, EXIT_OFFER } from "@/lib/ab/exitOffer";
import {
  CAMPAIGNS,
  PROFILE_COLUMNS,
  baseExclusion,
  escapeHtml,
  firstName,
  type CampaignProfile,
  type RenderedEmail,
} from "@/lib/campaigns/relanceOffres";
import { OFFER48_REMINDER_EVENT } from "@/lib/campaigns/offre48Rappel";
import { campaignSender } from "@/lib/campaigns/sendBatch";
import { CHECKOUT_DAILY_EVENT, PRICES_SEEN_EVENT, PROMO20_EVENT, SALES_SERIES_EVENT } from "@/lib/campaigns/serieEvents";

// Email « -20 % pendant 48 h » (12/12, Nathan : « un email à tous ceux qui ont
// vu le paywall avec un code promo -20 % pendant 48 h, puis en second plan
// l'hebdo, et un titre choc », puis « des salves de 500 par heure jusqu'à ce
// qu'il n'y en ait plus »).
// - Audience : les comptes qui ont vu le paywall, avec les garde-fous des
//   autres campagnes (désabonnés, payants, admins, élèves de collège/lycée,
//   inscrits depuis moins de 3 jours…) et personne qui a déjà reçu un autre
//   email de vente aujourd'hui.
// - Le code STAGE20 est un coupon Stripe de 20 % sur le PREMIER paiement. Il
//   n'y a pas de champ à remplir : startCheckout l'applique tout seul pendant
//   48 h après l'envoi à CE compte (la durée est donc exacte pour chacun, même
//   si les salves s'étalent sur plusieurs heures).
// - L'hebdo (Offre Découverte, 6,99 €/semaine) n'est mentionnée que pour la
//   moitié des comptes du test A/B (exitOfferVariant) : l'autre moitié ne peut
//   pas la prendre, on ne la lui montre pas.
// - Salves de 500 par heure, de 9 h à 20 h (heure de Paris), jusqu'à épuisement.

export const PROMO20 = {
  code: "STAGE20",
  couponId: "STAGE20",
  percent: 20,
  hours: 48,
  event: PROMO20_EVENT,
  tag: "promo20_2026_12_12",
  salve: 500,
  gapMs: 50 * 60_000,
  // Pas avant 16 h à Paris le 12/12.
  start: Date.parse("2026-12-12T15:00:00Z"),
  // Fin : le lundi 14/12 à 20 h (heure de Paris). Au-delà, le passage horaire ne lit plus rien (coût Vercel).
  end: Date.parse("2026-12-14T19:00:00Z"),
  utm: "utm_source=email&utm_medium=relance&utm_campaign=promo20-1212",
} as const;

const HOUR_MS = 3_600_000;

/** Heure à Paris (0 à 23). */
export function parisHour(now: number): number {
  const part = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).find((x) => x.type === "hour");
  return Number(part?.value ?? NaN);
}

export type Promo20Plan = { kind: "skipped"; reason: "avant_debut" | "terminee" | "hors_horaires" | "deja_parti" } | { kind: "run"; size: number };

/** sentRecently : emails de la campagne partis dans les PROMO20.gapMs qui précèdent. */
export function planPromo20Salve(now: number, sentRecently: number): Promo20Plan {
  if (now < PROMO20.start) return { kind: "skipped", reason: "avant_debut" };
  if (now >= PROMO20.end) return { kind: "skipped", reason: "terminee" };
  const h = parisHour(now);
  if (h < 9 || h >= 20) return { kind: "skipped", reason: "hors_horaires" };
  const size = PROMO20.salve - Math.max(0, sentRecently);
  return size > 0 ? { kind: "run", size } : { kind: "skipped", reason: "deja_parti" };
}

/** Le compte a-t-il reçu l'email il y a moins de 48 h (date de l'événement) ? */
export function promo20StillValid(sentAt: string | number, now: number): boolean {
  const t = typeof sentAt === "number" ? sentAt : Date.parse(sentAt);
  return Number.isFinite(t) && t <= now && now < t + PROMO20.hours * HOUR_MS;
}

export function renderPromo20Email(p: CampaignProfile, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const greeting = name ? `Salut ${name},` : "Salut,";
  const deadline = formatParis(new Date(now + PROMO20.hours * HOUR_MS));
  // Le bouton mène droit au paiement Stripe (mensuel), code déjà appliqué ; auto=1 : connecté ou non, la page /paiement part vers Stripe toute seule (AutoSubmit).
  const link = goLink(p.id, "monthly", `${PROMO20.utm}&auto=1`, now);
  const weeklyLink = goLink(p.id, "weekly_exit", `${PROMO20.utm}&auto=1`, now);
  const unsubscribeUrl = unsubscribeUrlFor(p.id);
  const withWeekly = exitOfferVariant(p.id) === "offre";
  // Une lettre, pas une affiche (26/12) : ni bandeau, ni code en grand, ni
  // majuscules, ni pourcentage dans l'objet, qui envoient en Promotions. Le
  // code STAGE20 s'applique tout seul (startCheckout) : inutile de l'afficher.
  const subject = name ? `${name}, tu hésites pour Premium ?` : "Tu hésites pour Premium ?";
  const paragraphs = [
    "Tu as regardé Premium tout à l'heure, sans aller plus loin. C'est normal d'hésiter.",
    `Si le prix te freine, je t'enlève ${PROMO20.percent} % sur ton premier paiement. C'est déjà appliqué quand tu ouvres le lien, jusqu'au ${deadline}.`,
  ];
  const linkLabel = "Voir mon prix";
  const after = "Avec Premium, tu vois toutes les offres en clair et ta lettre est prête pour chacune. Il te reste à relire et à envoyer.";
  const weekly = `Tu veux juste essayer ? Il y a aussi une formule à ${EXIT_OFFER.price} par semaine, sans engagement, avec la même remise la première semaine.`;
  const weeklyLabel = "Voir la semaine";
  const reply = "Une question ? Réponds à cet email.";

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a;max-width:520px">
<p>${escapeHtml(greeting)}</p>
${paragraphs.map((t) => `<p>${escapeHtml(t)}</p>`).join("\n")}
<p><a href="${escapeHtml(link)}" style="color:#0c7a44;font-weight:bold">${linkLabel}</a></p>
<p>${escapeHtml(after)}</p>
${withWeekly ? `<p>${escapeHtml(weekly)} <a href="${escapeHtml(weeklyLink)}" style="color:#0c7a44">${weeklyLabel}</a></p>` : ""}
<p>${reply}</p>
<p>Nathan, de Stageio</p>
<p style="font-size:12px;color:#707070;margin-top:28px">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${unsubscribeUrl}" style="color:#707070">Ne plus recevoir ces emails</a>.</p>
</div>`;
  const text = [
    greeting,
    "",
    ...paragraphs.flatMap((t) => [t, ""]),
    `${linkLabel} : ${link}`,
    "",
    after,
    ...(withWeekly ? ["", weekly, `${weeklyLabel} : ${weeklyLink}`] : []),
    "",
    reply,
    "",
    "Nathan, de Stageio",
    "",
    "Tu reçois cet email parce que tu as un compte sur stageio.fr.",
    `Ne plus recevoir ces emails : ${unsubscribeUrl}`,
  ].join("\n");

  return { subject, html, text };
}

const RECENT_EMAIL_EVENTS = [SALES_SERIES_EVENT, CHECKOUT_DAILY_EVENT, PRICES_SEEN_EVENT, CAMPAIGNS.offres.event, CAMPAIGNS.dernierappel.event, CAMPAIGNS.nouveautes.event, OFFER48_REMINDER_EVENT];

export type Promo20Result =
  | { kind: "skipped"; reason: "no_sender" | "base_illisible" }
  | { kind: "sent"; sent: number; left: number; excluded: Record<string, number>; failures: string[] };

/** Envoie le lot suivant (size au plus). « done » quand plus personne n'est éligible (left = 0). */
export async function sendPromo20Batch(size: number, now: number = Date.now()): Promise<Promo20Result> {
  const from = campaignSender();
  if (!from) return { kind: "skipped", reason: "no_sender" };
  const db = createAdminClient();
  const events = (types: string[], since?: number) =>
    fetchAllRowsByIdCursor<{ id: string; user_id: string; created_at: string }>((afterId, limit) => {
      let q = db.from("user_events").select("id, user_id, created_at").in("event_type", types);
      if (since !== undefined) q = q.gte("created_at", new Date(since).toISOString());
      if (afterId) q = q.gt("id", afterId);
      return q.order("id").limit(limit);
    });

  const parisMidnight = (() => {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    return Date.parse(`${day}T00:00:00+01:00`);
  })();

  let eligible: CampaignProfile[];
  const excluded: Record<string, number> = {};
  try {
    const [views, already, recent] = await Promise.all([events(["paywall_viewed"]), events([PROMO20.event]), events(RECENT_EMAIL_EVENTS, parisMidnight)]);
    const lastView = new Map<string, number>();
    for (const v of views) lastView.set(v.user_id, Math.max(lastView.get(v.user_id) ?? 0, Date.parse(v.created_at)));
    const sent = new Set(already.map((r) => r.user_id));
    const recentEmail = new Set(recent.map((r) => r.user_id));
    const ids = [...lastView.keys()].filter((id) => !sent.has(id));
    const profiles: CampaignProfile[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await db.from("profiles").select(PROFILE_COLUMNS).in("id", ids.slice(i, i + 100)).is("school_stage", null);
      if (error) throw new Error(error.message);
      profiles.push(...((data ?? []) as unknown as CampaignProfile[]));
    }
    eligible = [];
    for (const p of profiles) {
      const reason = baseExclusion(p, sent, now) ?? (recentEmail.has(p.id) ? "email_aujourdhui" : null);
      if (reason) excluded[reason] = (excluded[reason] ?? 0) + 1;
      else eligible.push(p);
    }
    // Les plus récemment venus d'abord (les plus près de payer).
    eligible.sort((a, b) => (lastView.get(b.id) ?? 0) - (lastView.get(a.id) ?? 0));
  } catch (e) {
    console.error("promo20: base illisible, rien envoyé", e instanceof Error ? e.message : e);
    return { kind: "skipped", reason: "base_illisible" };
  }

  const toSend = eligible.slice(0, size);
  const resend = getResendClient();
  let count = 0;
  const failures: string[] = [];
  // Comme les autres campagnes : chaque compte est noté AVANT l'envoi (c'est
  // aussi ce qui déclenche les 48 h du code), dé-noté si Resend refuse.
  for (let i = 0; i < toSend.length; i += 100) {
    const chunk = toSend.slice(i, i + 100);
    const { data: reserved, error: reserveError } = await db
      .from("user_events")
      .insert(chunk.map((p) => ({ user_id: p.id, event_type: PROMO20.event, metadata: { variant: exitOfferVariant(p.id) } })))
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
      if (error) console.error("promo20: dé-notage en échec", error.message);
    };
    const payload = chunk.map((p) => {
      const email = renderPromo20Email(p, now);
      return {
        from,
        to: p.email as string,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: unsubscribeHeaders(p.id),
        tags: [{ name: "campaign", value: PROMO20.tag }],
      };
    });
    const { data, error } = await resend.batch.send(payload, {
      batchValidation: "permissive",
      idempotencyKey: `${PROMO20.tag}-${chunk[0].id}-${chunk[chunk.length - 1].id}`,
    });
    if (error || !data) {
      await release(chunk.map((p) => p.id));
      failures.push(error?.message ?? "réponse vide de Resend");
      break;
    }
    const rejected = (data.errors ?? []).map((e) => chunk[e.index]).filter(Boolean);
    await release(rejected.map((p) => p.id));
    for (const e of data.errors ?? []) failures.push(`${chunk[e.index]?.email}: ${e.message}`);
    count += chunk.length - rejected.length;
  }
  return { kind: "sent", sent: count, left: Math.max(0, eligible.length - count), excluded, failures };
}

/** Fin du code STAGE20 de ce compte (email reçu il y a moins de 48 h), sinon null. */
export async function promo20DeadlineFor(userId: string, now: number = Date.now()): Promise<number | null> {
  const { data } = await createAdminClient()
    .from("user_events")
    .select("created_at")
    .eq("user_id", userId)
    .eq("event_type", PROMO20.event)
    .gte("created_at", new Date(now - PROMO20.hours * HOUR_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  const at = data?.[0]?.created_at;
  return at && promo20StillValid(at, now) ? Date.parse(at) + PROMO20.hours * HOUR_MS : null;
}
