import { createAdminClient } from "@/lib/supabase/admin";
import { getResendClient } from "@/lib/resend/client";
import { unsubscribeHeaders } from "@/lib/resend/unsubscribe";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { isPremium } from "@/lib/subscription/isPremium";
import { campaignSender } from "@/lib/campaigns/sendBatch";
import { PROFILE_COLUMNS, type CampaignProfile } from "@/lib/campaigns/relanceOffres";
import { PROMO20, renderPromo20Email } from "@/lib/campaigns/promo20";

// Relance « -20 % » 20 minutes après la première vue du paywall (13/12,
// Nathan : « à chaque fois qu'une personne quitte le paywall, une relance 20
// minutes plus tard avec le code à -20 % sur toutes les offres »).
// - Programmée chez Resend au moment de la vue (pas de cron), annulée par le
//   webhook si la personne paie avant (cancelExitPromoAfterPayment).
// - Une seule fois par compte : l'événement du code (PROMO20.event) sert de
//   marqueur, comme pour la campagne du 12/12. Son horodatage est l'heure
//   d'envoi : les 48 h du code (startCheckout) partent de l'email, pas avant.
export const EXIT_PROMO_DELAY_MS = 20 * 60_000;

export async function scheduleExitPromo(userId: string, now: number = Date.now()): Promise<void> {
  const from = campaignSender();
  if (!from) return;
  const db = createAdminClient();
  const { data: done } = await db.from("user_events").select("id").eq("user_id", userId).eq("event_type", PROMO20.event).limit(1);
  if (done && done.length > 0) return;
  const { data } = await db.from("profiles").select(`${PROFILE_COLUMNS}, school_stage`).eq("id", userId).maybeSingle();
  const p = data as unknown as (CampaignProfile & { school_stage: string | null }) | null;
  if (!p?.email || !p.notify_new_offers || p.school_stage || isAdminEmail(p.email) || isPremium(p) || p.total_paid_cents > 0) return;

  const sendAt = now + EXIT_PROMO_DELAY_MS;
  const { data: row, error: reserveError } = await db
    .from("user_events")
    .insert({ user_id: userId, event_type: PROMO20.event, created_at: new Date(sendAt).toISOString(), metadata: { source: "paywall_exit" } })
    .select("id")
    .single();
  if (reserveError || !row) return;
  const email = renderPromo20Email(p, sendAt);
  const { data: sent, error } = await getResendClient().emails.send({
    from,
    to: p.email,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: unsubscribeHeaders(p.id),
    scheduledAt: new Date(sendAt).toISOString(),
    tags: [{ name: "campaign", value: "promo20_exit" }],
  });
  if (error || !sent) {
    console.error("scheduleExitPromo failed", error);
    await db.from("user_events").delete().eq("id", row.id);
    return;
  }
  await db.from("user_events").update({ metadata: { source: "paywall_exit", emailId: sent.id } }).eq("id", row.id);
}

/** Paiement abouti : la relance encore en attente ne part plus. */
export async function cancelExitPromoAfterPayment(userId: string): Promise<void> {
  const { data } = await createAdminClient()
    .from("user_events")
    .select("metadata")
    .eq("user_id", userId)
    .eq("event_type", PROMO20.event)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString())
    .limit(5);
  const ids = (data ?? []).map((e) => (e.metadata as { emailId?: unknown } | null)?.emailId).filter((id): id is string => typeof id === "string");
  const resend = getResendClient();
  await Promise.all(ids.map((id) => resend.emails.cancel(id).catch(() => null)));
}
