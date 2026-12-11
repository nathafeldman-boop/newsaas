import { createAdminClient } from "@/lib/supabase/admin";
import {
  GUARANTEE_OFFERED_EVENT,
  GUARANTEE_REQUESTED_EVENT,
  guaranteeCoversPurchase,
  guaranteeWindow,
  guarantee48Window,
  guarantee1mWindow,
  GUARANTEE_1M,
  GUARANTEE_48H_APPLICATIONS,
  isOneMonthGuaranteePurchase,
  longestStreak,
  parisDay,
  isNewGuaranteePurchase,
  SENT_APPLICATION_STATUSES,
} from "@/lib/premium/guaranteeTerms";

// Côté serveur de la garantie (conditions et constantes dans guaranteeTerms).
const PAID_STATUSES = ["active", "lifetime"];

export type GuaranteeStatus = {
  opensAt: Date;
  closesAt: Date;
  likes: number;
  requestedAt: string | null;
};

// null = pas de garantie sur cet achat (message jamais vu avant l'achat,
// accès offert, rien payé, ou accès à vie acheté à partir du 31/10).
export async function getGuaranteeStatus(
  userId: string,
  profile: { subscription_status: string | null; premium_activated_at: string | null; total_paid_cents: number | null },
): Promise<GuaranteeStatus | null> {
  const activatedAt = profile.premium_activated_at;
  if (!activatedAt || !PAID_STATUSES.includes(profile.subscription_status ?? "") || !(profile.total_paid_cents ?? 0)) {
    return null;
  }
  if (!guaranteeCoversPurchase(profile.subscription_status, activatedAt)) return null;
  // Achats à partir du 26/11 : garantie 48 h (demande par email, CGV), plus celle des 2 mois.
  if (isNewGuaranteePurchase(activatedAt)) return null;
  const admin = createAdminClient();
  const { data: offered, error: offeredError } = await admin
    .from("user_events")
    .select("id")
    .eq("user_id", userId)
    .eq("event_type", GUARANTEE_OFFERED_EVENT)
    .lte("created_at", activatedAt)
    .limit(1);
  if (offeredError) throw new Error(offeredError.message);
  if (!offered?.length) return null;

  const { opensAt, closesAt } = guaranteeWindow(activatedAt);
  const [{ count: likes, error: likesError }, { data: requested, error: requestedError }] = await Promise.all([
    admin
      .from("swipes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("direction", "like")
      .gte("created_at", activatedAt)
      .lte("created_at", opensAt.toISOString()),
    admin
      .from("user_events")
      .select("created_at")
      .eq("user_id", userId)
      .eq("event_type", GUARANTEE_REQUESTED_EVENT)
      .gte("created_at", activatedAt)
      .limit(1),
  ]);
  if (likesError) throw new Error(likesError.message);
  if (requestedError) throw new Error(requestedError.message);
  return { opensAt, closesAt, likes: likes ?? 0, requestedAt: requested?.[0]?.created_at ?? null };
}

export type Guarantee48Status = {
  /** « 48h » : achats du 26/11 au 9/12 ; « 1m » : achats à partir du 11/12 (GUARANTEE_1M). */
  kind: "48h" | "1m";
  /** Candidatures à envoyer avant deadline. */
  required: number;
  paidAt: Date;
  /** Fin des 48 h pour envoyer les candidatures. */
  deadline: Date;
  opensAt: Date;
  closesAt: Date;
  applications: number;
  cvDone: boolean;
  profileDone: boolean;
  /** Garantie 1 mois : plus longue suite de jours de connexion pendant les 30 jours (null pour la 48 h). */
  streak: number | null;
  requestedAt: string | null;
};

// Garantie 48 h (achats à partir du 26/11) : candidatures envoyées dans les
// 48 h, CV et profil, fenêtre de demande. null = pas couvert (accès offert,
// rien payé, accès à vie récent, achat d'avant le 26/11).
export async function getGuarantee48Status(
  userId: string,
  profile: {
    subscription_status: string | null;
    premium_activated_at: string | null;
    total_paid_cents: number | null;
    cv_path?: string | null;
    onboarding_completed?: boolean | null;
  },
): Promise<Guarantee48Status | null> {
  const activatedAt = profile.premium_activated_at;
  if (!activatedAt || !PAID_STATUSES.includes(profile.subscription_status ?? "") || !(profile.total_paid_cents ?? 0)) return null;
  if (!isNewGuaranteePurchase(activatedAt)) return null;
  if (!guaranteeCoversPurchase(profile.subscription_status, activatedAt)) return null;
  const oneMonth = isOneMonthGuaranteePurchase(activatedAt);
  const { deadline, opensAt, closesAt } = oneMonth ? guarantee1mWindow(activatedAt) : guarantee48Window(activatedAt);
  const admin = createAdminClient();
  const [{ count, error }, { data: requested, error: requestedError }] = await Promise.all([
    admin
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", SENT_APPLICATION_STATUSES)
      .gte("applied_at", activatedAt)
      .lte("applied_at", deadline.toISOString()),
    admin
      .from("user_events")
      .select("created_at")
      .eq("user_id", userId)
      .eq("event_type", GUARANTEE_REQUESTED_EVENT)
      .gte("created_at", activatedAt)
      .limit(1),
  ]);
  if (error) throw new Error(error.message);
  if (requestedError) throw new Error(requestedError.message);
  let streak: number | null = null;
  if (oneMonth) {
    const { data: days, error: daysError } = await admin
      .from("active_days")
      .select("day")
      .eq("user_id", userId)
      .gte("day", parisDay(new Date(activatedAt)))
      .lte("day", parisDay(deadline));
    if (daysError) console.error("guarantee: active_days read failed", daysError);
    streak = longestStreak((days ?? []).map((d: { day: string }) => d.day));
  }
  return {
    kind: oneMonth ? "1m" : "48h",
    required: oneMonth ? GUARANTEE_1M.applications : GUARANTEE_48H_APPLICATIONS,
    paidAt: new Date(activatedAt),
    deadline,
    opensAt,
    closesAt,
    applications: count ?? 0,
    cvDone: !!profile.cv_path,
    profileDone: !!profile.onboarding_completed,
    streak,
    requestedAt: requested?.[0]?.created_at ?? null,
  };
}
