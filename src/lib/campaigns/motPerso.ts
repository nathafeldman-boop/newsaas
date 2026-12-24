import { createAdminClient } from "@/lib/supabase/admin";
import { getResendClient } from "@/lib/resend/client";
import { fromWithName } from "@/lib/resend/sender";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { CONTACT_EMAIL } from "@/lib/site";
import { PROFILE_COLUMNS, escapeHtml, firstName, type CampaignProfile, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { CHECKOUT_DAILY_EVENT, NOEL3_EVENT, PAYMENT_REFUSED_EVENT } from "@/lib/campaigns/serieEvents";
import { noel3Exclusion } from "@/lib/campaigns/noel3";

// Mot du 24/12 au soir (Nathan : « au moins un paiement ce soir avant minuit ») :
// un message court, sans affiche, à ceux qui viennent de regarder les prix sans
// ouvrir le paiement. Une seule fois par compte, une seule soirée.
export const MOT_EVENT = "email_mot_perso_2026_12";
export const MOT_WINDOW = { from: Date.parse("2026-12-24T20:30:00Z"), until: Date.parse("2026-12-24T21:30:00Z") } as const;
const MAX = 40;
const SEEN_MS = 72 * 3_600_000;
const UTM = "utm_source=email&utm_medium=relance&utm_campaign=mot-perso-1224";

export function renderMotPerso(p: Pick<CampaignProfile, "id" | "full_name">, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const link = goLink(p.id, "monthly", `${UTM}&auto=1`, now);
  const off = unsubscribeUrlFor(p.id);
  const paras = [
    `Salut${name ? ` ${name}` : ""},`,
    "Tu as regardé les prix de Stageio ces jours-ci, sans aller plus loin. Qu'est-ce qui t'a fait hésiter ? Le prix, un doute, un truc pas clair ?",
    "Réponds à cet email, même en trois mots.",
    "Et si c'était juste le prix : ton premier mois est à 3 €, puis 9,99 € par mois. Tu arrêtes quand tu veux.",
  ];
  const S = "font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;margin:0 0 16px";
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:20px;background:#ffffff"><div style="max-width:520px">
${paras.map((t) => `<p style="${S}">${escapeHtml(t).replace(/ (€|:|\?)/g, "&nbsp;$1")}</p>`).join("\n")}
<p style="${S}"><a href="${escapeHtml(link)}" style="color:#0b6b3b;font-weight:bold">Prendre mon mois à 3&nbsp;€</a></p>
<p style="${S}">Joyeux Noël,<br>Nathan, de Stageio</p>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.5;color:#666666;margin:24px 0 0">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${escapeHtml(off)}" style="color:#666666">Ne plus recevoir ces emails</a></p>
</div></body></html>`;
  const text = [...paras.flatMap((t) => [t, ""]), `Prendre mon mois à 3 € : ${link}`, "", "Joyeux Noël,", "Nathan, de Stageio", "", `Ne plus recevoir ces emails : ${off}`].join("\n");
  return { subject: name ? `${name}, qu'est-ce qui t'a fait hésiter ?` : "Qu'est-ce qui t'a fait hésiter ?", html, text };
}

export async function runMotPerso(now: number = Date.now()): Promise<string> {
  if (now < MOT_WINDOW.from || now >= MOT_WINDOW.until) return "hors_horaires";
  const db = createAdminClient();
  const ids = async (types: string[], since: number): Promise<Set<string>> => {
    const { data, error } = await db.from("user_events").select("user_id").in("event_type", types).gte("created_at", new Date(since).toISOString()).limit(1000);
    if (error || !data) throw new Error(error?.message ?? "événements illisibles");
    return new Set(data.map((e) => e.user_id as string));
  };
  const seen = await ids(["paywall_viewed"], now - SEEN_MS);
  if (seen.size === 0) return "personne";
  // Paiement déjà ouvert : relancé (ou bloqué par Stripe) par ailleurs, on n'insiste pas.
  const skip = await ids([MOT_EVENT, "checkout_opened", CHECKOUT_DAILY_EVENT, PAYMENT_REFUSED_EVENT], now - 30 * 86_400_000);
  const { data, error } = await db.from("profiles").select(`${PROFILE_COLUMNS}, birth_date`).in("id", [...seen].filter((id) => !skip.has(id))).is("school_stage", null);
  if (error || !data) throw new Error(error?.message ?? "profils illisibles");
  const targets = (data as unknown as CampaignProfile[]).filter((p) => noel3Exclusion(p, { received: new Set(), interested: seen }, now) === null).slice(0, MAX);
  if (targets.length === 0) return "deja_envoye";
  // Le prix à 3 € doit être ouvert sur le compte avant que le lien parte.
  const { data: noel, error: noelError } = await db.from("user_events").select("user_id").eq("event_type", NOEL3_EVENT).in("user_id", targets.map((p) => p.id));
  if (noelError || !noel) throw new Error(noelError?.message ?? "offres illisibles");
  const has = new Set(noel.map((e) => e.user_id as string));
  const rows = targets.flatMap((p) => [
    { user_id: p.id, event_type: MOT_EVENT, metadata: {} },
    ...(has.has(p.id) ? [] : [{ user_id: p.id, event_type: NOEL3_EVENT, metadata: { version: "mot" } }]),
  ]);
  const { error: noteError } = await db.from("user_events").insert(rows);
  if (noteError) throw new Error(noteError.message);
  const { error: sendError } = await getResendClient().batch.send(
    targets.map((p) => ({ from: fromWithName("Nathan de Stageio"), to: p.email as string, replyTo: CONTACT_EMAIL, ...renderMotPerso(p, now), headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: MOT_EVENT }] })),
    { idempotencyKey: `${MOT_EVENT}-${targets[0].id}-${targets.length}` },
  );
  // Noté avant l'envoi : en cas de doute, personne ne le reçoit deux fois.
  return sendError ? `echec: ${sendError.message}` : `envoye: ${targets.length}`;
}
