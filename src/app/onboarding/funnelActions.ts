"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { startCheckout } from "@/lib/stripe/startCheckout";
import { isFunnelPlanKey } from "@/lib/funnels/plans";
import type { ContractType } from "@/types/database";
import { CONSENT_AGE, ageOn } from "@/lib/schoolStage/levels";

export type FunnelPreview = { count: number; offers: { title: string; company: string | null; location: string | null }[] };

// Aperçu des offres dans les funnels Stageia et Jowbly : vrai nombre et vraies
// offres de la base, jamais de chiffre inventé. Élargit la recherche (contrat
// seul) si rien ne correspond, plutôt que d'afficher « 0 ».
export async function funnelPreviewAction(input: { contracts: string[]; jobs: string[]; city: string }): Promise<FunnelPreview> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { count: 0, offers: [] };
  const contracts = input.contracts.filter((c): c is ContractType => ["cdi", "cdd", "alternance", "stage"].includes(c));
  const word = (v: string) => v.replace(/[%_,()*\\]/g, " ").trim().split(/\s+/)[0] ?? "";
  const jobWords = input.jobs.map(word).filter((w) => w.length >= 3).slice(0, 3);
  const place = input.city.split(" (")[0].replace(/[%_,()*\\]/g, " ").trim();
  const build = (withJobs: boolean, withCity: boolean) => {
    let q = supabase.from("offers").select("title, company, location", { count: "exact" }).eq("is_active", true).eq("seo_only", false).order("created_at", { ascending: false }).limit(5);
    if (contracts.length > 0) q = q.in("contract_type", contracts);
    if (withJobs && jobWords.length > 0) q = q.or(jobWords.map((w) => `title.ilike.%${w}%`).join(","));
    if (withCity && place.length >= 2) q = q.ilike("location", `%${place}%`);
    return q;
  };
  for (const [j, c] of [[true, true], [true, false], [false, true], [false, false]] as const) {
    const { data, count, error } = await build(j, c);
    if (!error && (count ?? 0) > 0) return { count: count ?? 0, offers: (data ?? []).map((o) => ({ title: o.title, company: o.company, location: o.location })) };
  }
  return { count: 0, offers: [] };
}

// Paiement d'une formule d'un funnel (Stageia ou Jowbly) : mêmes garde-fous que
// createCheckoutSessionAction (connexion, moins de 15 ans), la formule est
// vérifiée dans startCheckout (groupe du compte).
export async function startFunnelCheckoutAction(plan: string): Promise<{ redirectTo: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { redirectTo: "/login?next=/premium" };
  if (!isFunnelPlanKey(plan)) return { redirectTo: "/premium" };
  const { data: p } = await supabase.from("profiles").select("birth_date").eq("id", user.id).maybeSingle();
  if ((ageOn(p?.birth_date) ?? 99) < CONSENT_AGE && (await cookies()).get("parent_pays")?.value !== "1") return { redirectTo: "/premium?error=parent" };
  const result = await startCheckout({ id: user.id, email: user.email ?? null }, plan);
  if ("error" in result) return { redirectTo: `/premium?error=${result.error}` };
  return { redirectTo: result.url };
}

// Raison donnée en fermant le paywall du funnel Jowbly (« Qu'est-ce qui te
// retient ? ») : notée dans l'historique du compte.
export async function logFunnelWhyAction(reason: string): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from("user_events").insert({ user_id: user.id, event_type: "funnel_exit_reason", metadata: { reason: reason.slice(0, 120) } });
  if (error) console.error("funnel_exit_reason", error.message);
}
