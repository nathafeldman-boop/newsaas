import { createAdminClient } from "@/lib/supabase/admin";
import { getResendClient } from "@/lib/resend/client";
import { fromWithName } from "@/lib/resend/sender";
import { unsubscribeHeaders, unsubscribeUrlFor } from "@/lib/resend/unsubscribe";
import { goLink } from "@/lib/premium/goLink";
import { CONTACT_EMAIL } from "@/lib/site";
import { isAdminEmail } from "@/lib/admin/assertAdmin";
import { escapeHtml, firstName, type RenderedEmail } from "@/lib/campaigns/relanceOffres";
import { NOEL3_EVENT, PROMO20_EVENT } from "@/lib/campaigns/serieEvents";
import { switchableSubscription } from "@/lib/stripe/lifetimeSwitch";
import type { Profile } from "@/types/database";

// 25/12 : deux mots personnels, une seule fois par compte, le même jour.
// - abonnés : passer à l'accès à vie au prix de Noël (l'abonnement s'arrête) ;
// - anciens abonnés jamais contactés pour Noël : le mois à 3 € ou l'accès à vie.
export const PASSAGE_EVENT = "email_passage_vie_2026_12";
export const PASSAGE_WINDOW = { from: Date.parse("2026-12-25T09:30:00Z"), until: Date.parse("2026-12-25T11:00:00Z") } as const;
export const PASSAGE_LIFETIME_CENTS = 3200;
const DAY = 86_400_000;
const MAX = 100;
const UTM = "utm_source=email&utm_medium=relance&utm_campaign=passage-vie-1225";

export type PassageProfile = Pick<
  Profile,
  "id" | "email" | "full_name" | "notify_new_offers" | "birth_date" | "search_completed_at" | "subscription_status" | "stripe_subscription_id" | "current_period_end" | "premium_tier" | "subscription_price_cents" | "subscription_interval" | "total_paid_cents"
>;
const COLUMNS =
  "id, email, full_name, notify_new_offers, birth_date, search_completed_at, subscription_status, stripe_subscription_id, current_period_end, premium_tier, subscription_price_cents, subscription_interval, total_paid_cents";

export type PassageKind = "abonne" | "ancien";

export function passageKind(p: PassageProfile, now: number): PassageKind | null {
  if (!p.email || isAdminEmail(p.email) || p.notify_new_offers === false || p.search_completed_at) return null;
  if (p.birth_date && Date.parse(p.birth_date) > now - 18 * 365.25 * DAY) return null;
  if (!p.total_paid_cents) return null;
  if (p.subscription_status === "canceled") return "ancien";
  if (!switchableSubscription(p) || !p.subscription_price_cents) return null;
  if (p.subscription_interval !== "month" && p.subscription_interval !== "week") return null;
  // Fin de période connue et à moins d'un mois : écarte les trimestriels, déjà payés pour longtemps.
  const end = p.current_period_end ? Date.parse(p.current_period_end) : NaN;
  if (!(end > now && end < now + 32 * DAY)) return null;
  return "abonne";
}

const euros = (cents: number) => `${(cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })} €`;

export function renderPassage(p: PassageProfile, kind: PassageKind, now: number): RenderedEmail {
  const name = firstName(p.full_name);
  const hello = `Salut${name ? ` ${name}` : ""},`;
  const off = unsubscribeUrlFor(p.id);
  let paras: string[];
  let links: { label: string; url: string }[];
  let subject: string;
  if (kind === "abonne") {
    const cents = p.subscription_price_cents!;
    const week = p.subscription_interval === "week";
    const periods = Math.ceil(PASSAGE_LIFETIME_CENTS / cents);
    subject = "Ton abonnement Stageio : payer une fois et arrêter là";
    paras = [
      hello,
      `Merci d'être abonné à Stageio. Tu paies ${euros(cents)} par ${week ? "semaine" : "mois"}. Jusqu'au 31 décembre, tu peux passer à l'accès à vie pour ${euros(PASSAGE_LIFETIME_CENTS)}, payés une seule fois.`,
      "Ton abonnement s'arrête dès le paiement : plus aucun prélèvement ensuite, et tu gardes tout ce que tu as aujourd'hui.",
      `C'est rentable si tu comptes garder Stageio encore ${periods} ${week ? "semaines" : "mois"} ou plus. Si tu penses arrêter avant, garde ton abonnement, il te coûtera moins cher.`,
    ];
    links = [{ label: `Passer à vie pour ${euros(PASSAGE_LIFETIME_CENTS)}`, url: goLink(p.id, "lifetime", `${UTM}&auto=1`, now) }];
  } else {
    subject = "Tu cherches encore ?";
    paras = [
      hello,
      "Tu as été abonné à Stageio, puis tu as arrêté. Si tu as trouvé, bravo, tu peux ignorer cet email.",
      `Si tu cherches encore, tu peux reprendre jusqu'au 31 décembre au prix de Noël : le premier mois à 3 €, puis 9,99 € par mois, et tu arrêtes quand tu veux. Ou l'accès à vie à ${euros(PASSAGE_LIFETIME_CENTS)}, payé une seule fois.`,
      "Et si quelque chose ne t'avait pas plu, réponds-moi, ça m'aide.",
    ];
    links = [
      { label: "Reprendre pour 3 €", url: goLink(p.id, "monthly", `${UTM}&auto=1`, now) },
      { label: `L'accès à vie à ${euros(PASSAGE_LIFETIME_CENTS)}`, url: goLink(p.id, "lifetime", `${UTM}&auto=1`, now) },
    ];
  }
  const nb = (t: string) => escapeHtml(t).replace(/ (€|:|\?)/g, "&nbsp;$1");
  const S = "font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;margin:0 0 16px";
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:20px;background:#ffffff"><div style="max-width:520px">
${paras.map((t) => `<p style="${S}">${nb(t)}</p>`).join("\n")}
${links.map((l) => `<p style="${S}"><a href="${escapeHtml(l.url)}" style="color:#0b6b3b;font-weight:bold">${nb(l.label)}</a></p>`).join("\n")}
<p style="${S}">Joyeux Noël,<br>Nathan, de Stageio</p>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.5;color:#666666;margin:24px 0 0">Tu reçois cet email parce que tu as un compte sur stageio.fr. <a href="${escapeHtml(off)}" style="color:#666666">Ne plus recevoir ces emails</a></p>
</div></body></html>`;
  const text = [...paras.flatMap((t) => [t, ""]), ...links.flatMap((l) => [`${l.label} : ${l.url}`, ""]), "Joyeux Noël,", "Nathan, de Stageio", "", `Ne plus recevoir ces emails : ${off}`].join("\n");
  return { subject, html, text };
}

export async function runPassageVie(now: number = Date.now()): Promise<string> {
  if (now < PASSAGE_WINDOW.from || now >= PASSAGE_WINDOW.until) return "hors_horaires";
  const db = createAdminClient();
  const { data, error } = await db.from("profiles").select(COLUMNS).in("subscription_status", ["active", "trialing", "canceled"]).gt("total_paid_cents", 0).limit(1000);
  if (error || !data) throw new Error(error?.message ?? "profils illisibles");
  if (data.length === 1000) throw new Error("liste coupée à 1000 profils");
  const picked = (data as unknown as PassageProfile[]).flatMap((p) => {
    const kind = passageKind(p, now);
    return kind ? [{ p, kind }] : [];
  });
  if (picked.length === 0) return "personne";
  // Déjà écrit, ou promo reçue : on n'insiste pas.
  const { data: got, error: gotError } = await db
    .from("user_events")
    .select("user_id")
    .in("event_type", [PASSAGE_EVENT, NOEL3_EVENT, PROMO20_EVENT, "email_promo50_2026_12"])
    .in("user_id", picked.map((t) => t.p.id))
    .limit(1000);
  if (gotError || !got || got.length === 1000) throw new Error(gotError?.message ?? "événements illisibles");
  const skip = new Set(got.map((e) => e.user_id as string));
  const targets = picked.filter((t) => !skip.has(t.p.id)).slice(0, MAX);
  if (targets.length === 0) return "deja_envoye";
  // NOEL3_EVENT ouvre le prix de Noël sur le compte. Noté avant l'envoi : en
  // cas de doute, personne ne le reçoit deux fois.
  const { error: noteError } = await db.from("user_events").insert(
    targets.flatMap(({ p, kind }) => [
      { user_id: p.id, event_type: PASSAGE_EVENT, metadata: { kind } },
      { user_id: p.id, event_type: NOEL3_EVENT, metadata: { version: `passage_${kind}` } },
    ]),
  );
  if (noteError) throw new Error(noteError.message);
  const { error: sendError } = await getResendClient().batch.send(
    targets.map(({ p, kind }) => ({ from: fromWithName("Nathan de Stageio"), to: p.email as string, replyTo: CONTACT_EMAIL, ...renderPassage(p, kind, now), headers: unsubscribeHeaders(p.id), tags: [{ name: "campaign", value: PASSAGE_EVENT }] })),
    { idempotencyKey: `${PASSAGE_EVENT}-${targets[0].p.id}-${targets.length}` },
  );
  return sendError ? `echec: ${sendError.message}` : `envoye: ${targets.length}`;
}
