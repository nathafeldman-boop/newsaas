import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe/client";
import { isRefusedCut } from "@/lib/stripe/refusedPayment";
import { getResendClient } from "@/lib/resend/client";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { isPremium } from "@/lib/subscription/isPremium";
import { WINBACK_EVENT } from "@/lib/churn/outreach";
import { campaignSender } from "@/lib/campaigns/sendBatch";
import { PAYMENT_REFUSED_EVENT, PAYMENT_REFUSED_HOURS } from "@/lib/campaigns/serieEvents";
import { goLink, type GoPlan } from "@/lib/premium/goLink";
import { formatParis } from "@/lib/premium/guaranteeTerms";
import { planPricesFor, salePriceGroup } from "@/lib/pricing/plans";

// Renouvellement refusé (22/12, Nathan : « occupe-toi des paiements échoués »).
// La règle du 4/11 reste : refus = abonnement coupé tout de suite
// (lib/stripe/refusedPayment.ts). Mais la personne n'était pas prévenue : 50
// abonnés coupés depuis le 4/11, aucun revenu. Et en revenant, elle voyait le
// prix normal (20,79 €/mois), son prix de bienvenue étant passé depuis longtemps.
//
// Un email, une seule fois par refus, au passage du matin qui suit (cron
// relance-checkout) : ce qui s'est passé, rien n'a été débité, et un bouton
// pour reprendre. Il rouvre le prix de bienvenue pendant 48 h
// (lib/pricing/welcome.ts), le prix écrit est donc celui qui est encaissé.
// Exclus : désabonnés, abonnement repris, recherche terminée, élèves, admins,
// paiements bloqués pour fraude (Radar) et ceux qui ont déjà reçu le message
// de départ (lib/churn/outreach.ts) depuis ce refus.

const DAY_MS = 86_400_000;
export const REFUSED_WINDOW_MS = 30 * DAY_MS;
const TAG = "paiement_refuse";
const UTM = "utm_source=email&utm_medium=relance&utm_campaign=paiement-refuse";

export type Refusal = { customerId: string; invoiceId: string; subscriptionId: string; at: number };
export type RefusedProfile = {
  id: string;
  email: string | null;
  full_name: string | null;
  stripe_customer_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  notify_new_offers: boolean | null;
  search_completed_at: string | null;
};

type InvoiceLike = {
  id?: string;
  created: number;
  billing_reason: string | null;
  customer: string | { id: string } | null;
  parent?: { subscription_details?: { subscription: string | Stripe.Subscription } | null } | null;
};

/** Dernier renouvellement resté impayé, par client Stripe (pur, testable). */
export function refusalsFrom(invoices: InvoiceLike[]): Refusal[] {
  const latest = new Map<string, Refusal>();
  for (const inv of invoices) {
    if (inv.billing_reason !== "subscription_cycle" || !inv.id || !inv.customer) continue;
    const sub = inv.parent?.subscription_details?.subscription;
    if (!sub) continue;
    const subscriptionId = typeof sub === "string" ? sub : sub.id;
    const customerId = typeof inv.customer === "string" ? inv.customer : inv.customer.id;
    const at = inv.created * 1000;
    if (at > (latest.get(customerId)?.at ?? 0)) latest.set(customerId, { customerId, invoiceId: inv.id, subscriptionId, at });
  }
  return [...latest.values()];
}

/** Abonnement coupé par la règle du paiement refusé, et pas résilié par la personne. */
export function wasCutForRefusal(sub: Pick<Stripe.Subscription, "status" | "cancellation_details">): boolean {
  return sub.status === "canceled" && isRefusedCut(sub.cancellation_details?.comment);
}

/** À prévenir de ce refus ? events : emails déjà envoyés à ce compte (pur, testable). */
export function shouldNotifyRefusal(p: RefusedProfile, refusedAt: number, events: { event_type: string; created_at: string }[]): boolean {
  if (!p.email || isAdminEmail(p.email)) return false;
  if (p.notify_new_offers === false || p.search_completed_at) return false;
  if (isPremium(p)) return false;
  return !events.some((e) => Date.parse(e.created_at) >= refusedAt && (e.event_type === PAYMENT_REFUSED_EVENT || e.event_type === WINBACK_EVENT));
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderPaymentRefused(p: Pick<RefusedProfile, "id" | "full_name">, now: number) {
  const first = p.full_name?.trim().split(/\s+/)[0] ?? "";
  const name = first && first.length <= 30 ? first : null;
  const prices = planPricesFor(salePriceGroup(p.id));
  const deadline = formatParis(new Date(now + PAYMENT_REFUSED_HOURS * 3_600_000));
  const link = (plan: GoPlan) => goLink(p.id, plan, `${UTM}&auto=1`, now);
  const nb = (s: string) => escapeHtml(s).replace(/ (€)/g, "&nbsp;$1");

  const greeting = name ? `Salut ${name},` : "Salut,";
  const what = "Ta banque a refusé le dernier paiement de ton abonnement Stageio. Rien n'a été débité, et ton Premium s'est arrêté.";
  const why = "Le plus souvent, c'est un solde trop bas ce jour-là, une carte expirée ou les paiements en ligne désactivés. Tu peux payer avec la même carte, une autre, ou Apple Pay, Google Pay et PayPal.";
  const kept = "Ton compte, ton CV et tes candidatures sont toujours là.";
  const monthly = `Reprendre pour ${prices.monthly.welcome} par mois`;
  const lifetime = `Ou un seul paiement de ${prices.lifetime.welcome}, à vie, sans abonnement`;
  const until = `Ces prix tiennent jusqu'au ${deadline}. Sans engagement : tu résilies quand tu veux. Si tu ne veux pas reprendre, tu n'as rien à faire.`;

  return {
    subject: name ? `${name}, ton paiement Stageio n'est pas passé` : "Ton paiement Stageio n'est pas passé",
    html: `<div style="background:#f2f6f4;padding:20px 10px;font-family:Arial,Helvetica,sans-serif;color:#12211a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto">
<tr><td style="padding:4px 4px 14px;font-size:20px;font-weight:bold;color:#0c7a44">Stageio</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid #d5e5dc;border-radius:18px;padding:26px 22px;font-size:16px;line-height:1.55">
<div style="font-size:24px;font-weight:bold;line-height:1.25;margin:0 0 16px">Ton paiement n'est pas passé</div>
<p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
<p style="margin:0 0 12px">${escapeHtml(what)}</p>
<p style="margin:0 0 12px">${escapeHtml(why)}</p>
<p style="margin:0 0 20px">${escapeHtml(kept)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#0c7a44" style="background:#0c7a44;border-radius:12px"><a href="${escapeHtml(link("monthly"))}" style="display:block;color:#ffffff;text-decoration:none;padding:16px 12px;font-size:16px;font-weight:bold">${nb(monthly)}</a></td></tr></table>
<p style="margin:16px 0 0;text-align:center;font-size:15px"><a href="${escapeHtml(link("lifetime"))}" style="color:#0c7a44;font-weight:bold">${nb(lifetime)}</a></p>
<p style="margin:20px 0 0;font-size:14px;line-height:1.5;color:#55645c">${escapeHtml(until)}</p>
</td></tr>
<tr><td style="padding:18px 4px 0;font-size:15px">Nathan, de Stageio</td></tr>
<tr><td style="padding:18px 4px 6px;font-size:12px;line-height:1.5;color:#55645c">Paiement sécurisé par Stripe. Tu reçois cet email parce que tu étais abonné à stageio.fr. <a href="${unsubscribeUrlFor(p.id)}" style="color:#55645c">Ne plus recevoir d'emails de Stageio</a>.</td></tr>
</table>
</div>`,
    text: [greeting, "", what, "", why, "", kept, "", `${monthly} : ${link("monthly")}`, "", `${lifetime} : ${link("lifetime")}`, "", until, "", "Nathan, de Stageio", "", `Ne plus recevoir d'emails de Stageio : ${unsubscribeUrlFor(p.id)}`].join("\n"),
  };
}

export type PaymentRefusedResult = { kind: "no_sender" } | { kind: "sent"; refusals: number; candidates: number; sent: number; failures: string[] };

export async function sendPaymentRefusedEmails(now: number = Date.now()): Promise<PaymentRefusedResult> {
  const from = campaignSender();
  if (!from) return { kind: "no_sender" };

  const stripe = getStripeClient();
  const since = Math.floor((now - REFUSED_WINDOW_MS) / 1000);
  const invoices: InvoiceLike[] = [];
  for await (const inv of stripe.invoices.list({ status: "open", created: { gte: since }, limit: 100 })) {
    invoices.push(inv);
  }
  // Compte Stripe partagé avec d'autres sites : seuls les clients rattachés à un compte Stageio comptent.
  const refusals = refusalsFrom(invoices);
  if (refusals.length === 0) return { kind: "sent", refusals: 0, candidates: 0, sent: 0, failures: [] };

  const db = createAdminClient();
  const { data: profiles, error } = await db
    .from("profiles")
    .select("id, email, full_name, stripe_customer_id, subscription_status, current_period_end, notify_new_offers, search_completed_at")
    .is("school_stage", null)
    .in("stripe_customer_id", refusals.map((r) => r.customerId));
  if (error) throw new Error(error.message);
  const { data: events, error: eventsError } = await db
    .from("user_events")
    .select("user_id, event_type, created_at")
    .in("event_type", [PAYMENT_REFUSED_EVENT, WINBACK_EVENT])
    .in("user_id", (profiles ?? []).map((p) => p.id))
    .gte("created_at", new Date(now - REFUSED_WINDOW_MS).toISOString());
  if (eventsError) throw new Error(eventsError.message);

  const byCustomer = new Map(refusals.map((r) => [r.customerId, r]));
  const failures: string[] = [];
  let candidates = 0;
  let sent = 0;
  for (const p of (profiles ?? []) as RefusedProfile[]) {
    const refusal = byCustomer.get(p.stripe_customer_id ?? "");
    if (!refusal || !shouldNotifyRefusal(p, refusal.at, (events ?? []).filter((e) => e.user_id === p.id))) continue;
    if (!wasCutForRefusal(await stripe.subscriptions.retrieve(refusal.subscriptionId))) continue;
    // Bloqué pour fraude par Radar : pas de relance.
    const { data: charges } = await stripe.charges.list({ customer: refusal.customerId, created: { gte: Math.floor(refusal.at / 1000) - 600 }, limit: 5 });
    if (charges.some((c) => c.outcome?.type === "blocked")) continue;
    candidates++;

    // Noté avant l'envoi, dé-noté si Resend refuse : jamais deux fois. La
    // note ouvre aussi le prix de bienvenue annoncé dans l'email.
    const { data: noted, error: noteError } = await db
      .from("user_events")
      .insert({ user_id: p.id, event_type: PAYMENT_REFUSED_EVENT, metadata: { invoiceId: refusal.invoiceId } })
      .select("id")
      .single();
    if (noteError || !noted) {
      failures.push(`Base indisponible : ${noteError?.message ?? "réponse vide"}`);
      break;
    }
    const { error: sendError } = await getResendClient().emails.send(
      { from, to: p.email as string, ...renderPaymentRefused(p, now), headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: TAG }] },
      { idempotencyKey: `${TAG}-${refusal.invoiceId}` },
    );
    if (sendError) {
      await db.from("user_events").delete().eq("id", noted.id);
      failures.push(`${p.id}: ${sendError.message}`);
    } else sent++;
  }
  return { kind: "sent", refusals: refusals.length, candidates, sent, failures };
}
