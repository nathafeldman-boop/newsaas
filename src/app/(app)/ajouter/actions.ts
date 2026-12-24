"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerEvent } from "@/lib/analytics/logServerEvent";
import { CONTRACT_LABEL } from "@/lib/offers/contractLabels";
import { fetchPublicHtml, safeUrl } from "@/lib/offers/safeFetch";
import { clampDraft, parseJobPage, userOfferExternalId, userOfferPrefix, type OfferDraft } from "@/lib/offers/userOffer";
import type { ContractType } from "@/types/database";

const READS_PER_HOUR = 40;
const ADDS_PER_DAY = 30;

export type ReadResult = { ok: true; draft: OfferDraft; complete: boolean } | { ok: false; error: string };

export async function readOfferLinkAction(link: string): Promise<ReadResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Reconnecte-toi pour ajouter une offre." };
  const url = safeUrl(String(link));
  if (!url) return { ok: false, error: "Ce lien n'est pas valide. Copie l'adresse complète de l'annonce." };

  const { count } = await createAdminClient()
    .from("user_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("event_type", "offer_link_read")
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= READS_PER_HOUR) return { ok: false, error: "Tu as lu beaucoup de liens d'un coup. Réessaie dans une heure." };

  const html = await fetchPublicHtml(url.href);
  const draft = html ? parseJobPage(html) : clampDraft({ title: "", company: "", location: "", contractType: null, description: "" });
  const complete = !!(draft.title && draft.company && draft.location && draft.contractType);
  await logServerEvent(supabase, user.id, "offer_link_read", { host: url.hostname, complete });
  return { ok: true, draft, complete };
}

export type AddResult = { ok: true; offerId: string } | { ok: false; error: string };

export async function addOfferAction(input: { link: string; title: string; company: string; location: string; contractType: string; description: string }): Promise<AddResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Reconnecte-toi pour ajouter une offre." };

  const link = String(input.link ?? "").trim();
  const url = link ? safeUrl(link) : null;
  if (link && !url) return { ok: false, error: "Ce lien n'est pas valide. Copie l'adresse complète de l'annonce." };
  if (!Object.hasOwn(CONTRACT_LABEL, input.contractType) || input.contractType === "stage_scolaire") return { ok: false, error: "Choisis le type de contrat." };
  const draft = clampDraft({
    title: String(input.title ?? ""),
    company: String(input.company ?? ""),
    location: String(input.location ?? ""),
    description: String(input.description ?? ""),
    contractType: input.contractType as ContractType,
  });
  if (!draft.title || !draft.company || !draft.location) return { ok: false, error: "Il manque le poste, l'entreprise ou la ville." };

  const admin = createAdminClient();
  const { count } = await admin
    .from("offers")
    .select("id", { count: "exact", head: true })
    .eq("source", "manuel")
    .like("external_id", `${userOfferPrefix(user.id)}%`)
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if ((count ?? 0) >= ADDS_PER_DAY) return { ok: false, error: `${ADDS_PER_DAY} offres ajoutées aujourd'hui : c'est le maximum par jour.` };

  const { data, error } = await admin
    .from("offers")
    .upsert(
      {
        title: draft.title,
        company: draft.company,
        location: draft.location,
        contract_type: draft.contractType!,
        description: draft.description || `${draft.title} chez ${draft.company}, ${draft.location}.`,
        apply_url: url?.href ?? null,
        source_url: url?.href ?? null,
        source: "manuel",
        external_id: userOfferExternalId(user.id, url?.href ?? `${draft.title}|${draft.company}|${draft.location}`.toLowerCase()),
        // Privée : jamais dans le deck, les pages publiques ni Google.
        is_active: false,
      },
      { onConflict: "source,external_id" },
    )
    .select("id")
    .single();
  if (error || !data) {
    console.error("addOfferAction failed", error?.message, { userId: user.id });
    return { ok: false, error: "L'offre n'a pas pu être ajoutée. Réessaie." };
  }

  // Dans les favoris comme les autres offres. Refusé en base pour un compte
  // gratuit qui a déjà utilisé son like offert : l'offre reste ouverte.
  const { error: likeError } = await supabase.from("swipes").upsert({ user_id: user.id, offer_id: data.id, direction: "like" }, { onConflict: "user_id,offer_id" });
  if (likeError && !/PREMIUM_REQUIRED/.test(likeError.message)) console.error("addOfferAction: favori non enregistré", likeError.message);
  await logServerEvent(supabase, user.id, "offer_added", { offerId: data.id, host: url?.hostname ?? null, contractType: draft.contractType });
  revalidatePath("/favoris");
  return { ok: true, offerId: data.id };
}
