"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CONSENT_AGE, ageOn } from "@/lib/schoolStage/levels";
import { createClient } from "@/lib/supabase/server";
import { getStripeClient } from "@/lib/stripe/client";
import { startCheckout } from "@/lib/stripe/startCheckout";
import { SITE_URL } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerEvent } from "@/lib/analytics/logServerEvent";
import { EXIT_OFFER, exitOfferVariant } from "@/lib/ab/exitOffer";
import { PARENT_LINK_EVENT } from "@/lib/campaigns/serieEvents";

export async function createCheckoutSessionAction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/premium");

  // "plan" est posé par un input hidden dans chaque carte de prix (voir
  // /premium) ; tout le reste dans startCheckout (garde-fous, prix, session).
  // Moins de 15 ans (18/11) : la case « c'est un parent qui paie » doit être cochée.
  const { data: p } = await supabase.from("profiles").select("birth_date").eq("id", user.id).maybeSingle();
  if ((ageOn(p?.birth_date) ?? 99) < CONSENT_AGE && (await cookies()).get("parent_pays")?.value !== "1") redirect("/premium?error=parent");
  const result = await startCheckout({ id: user.id, email: user.email ?? null }, formData.get("plan"));
  if ("error" in result) redirect(`/premium?error=${result.error}`);
  redirect(result.url);
}

// Paiement dans une fenêtre de l'appli (test A/B du 10/12, lib/ab/checkout.ts) :
// mêmes garde-fous que createCheckoutSessionAction, mais renvoie la clé de la
// session au lieu de rediriger. En cas de refus : l'adresse où envoyer la
// personne (connexion, accord parental, message d'erreur du paywall).
export async function createEmbeddedCheckoutAction(plan: string): Promise<{ clientSecret: string } | { redirectTo: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { redirectTo: "/login?next=/premium" };
  const { data: p } = await supabase.from("profiles").select("birth_date").eq("id", user.id).maybeSingle();
  if ((ageOn(p?.birth_date) ?? 99) < CONSENT_AGE && (await cookies()).get("parent_pays")?.value !== "1") return { redirectTo: "/premium?error=parent" };
  const result = await startCheckout({ id: user.id, email: user.email ?? null }, plan, { embedded: true });
  if ("error" in result) return { redirectTo: `/premium?error=${result.error}` };
  // Pas de clé (fenêtre refusée par Stripe) : la page Stripe habituelle.
  return result.clientSecret ? { clientSecret: result.clientSecret } : { redirectTo: result.url };
}

export async function createPortalSessionAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/premium");

  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .single();

  if (!profile?.stripe_customer_id) {
    redirect("/premium?error=no_subscription");
  }

  const stripe = getStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: profile.stripe_customer_id,
    return_url: `${SITE_URL}/profil`,
  });

  redirect(session.url);
}

// Lien de paiement envoyé à un parent (25/12) : noté une seule fois par compte,
// il tient le prix de bienvenue 48 h (lib/pricing/welcome.ts).
export async function logParentLinkAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const admin = createAdminClient();
  const { count, error } = await admin
    .from("user_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("event_type", PARENT_LINK_EVENT);
  if (error || (count ?? 0) > 0) return;
  await logServerEvent(admin, user.id, PARENT_LINK_EVENT);
}

// Offre de sortie (12/12) : affichage noté pour le test A/B (onglet Tests de prix).
export async function logExitOfferShownAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await logServerEvent(createAdminClient(), user.id, EXIT_OFFER.shownEvent, { variant: exitOfferVariant(user.id) }).catch(() => undefined);
}
