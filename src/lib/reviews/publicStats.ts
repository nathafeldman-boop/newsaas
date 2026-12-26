import { createAdminClient } from "@/lib/supabase/admin";

// Lecture publique (page d'accueil, hors compte) d'un agrégat sur les avis
// approuvés -- policy RLS de `reviews` ne permet qu'à chacun de lire son
// propre avis (voir supabase/migrations/20260904000000_admin_dashboard_v2.sql),
// donc le client admin est nécessaire ici. On n'expose jamais que des
// agrégats/contenus déjà `status = 'approved'`, jamais de ligne brute ou de
// donnée en attente de modération.

// Note moyenne : calculée sur TOUS les avis reçus, y compris ceux dont le
// texte n'est pas publié (26/12). Ne compter que les avis approuvés donnait
// « 5/5 » alors que les avis à 1 étoile étaient écartés : trompeur, et
// interdit (Code de la consommation, L121-4). En dessous de
// MIN_REVIEWS_FOR_AVERAGE avis, aucune note n'est affichée (ni dans les
// données pour Google).
export const MIN_REVIEWS_FOR_AVERAGE = 30;

export function reviewStatsOf(ratings: { rating: number }[]): { count: number; average: number | null } {
  if (ratings.length < MIN_REVIEWS_FOR_AVERAGE) return { count: 0, average: null };
  const average = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
  return { count: ratings.length, average: Math.round(average * 10) / 10 };
}

export async function getPublicReviewStats(): Promise<{ count: number; average: number | null }> {
  const admin = createAdminClient();
  // Borné par prudence (voir /admin même souci sur cette table) : jamais de
  // truncation silencieuse du Max Rows Supabase si "reviews" grossit un jour.
  const { data, error } = await admin.from("reviews").select("rating").limit(5000);
  if (error) console.error("getPublicReviewStats: reviews query failed", error);
  return reviewStatsOf(data ?? []);
}

export type PublicTestimonial = { quote: string; author: string; rating: number; /** Origine affichée (défaut : avis laissé sur Stageio). */ via?: string };

export async function getPublicTestimonials(limit: number): Promise<PublicTestimonial[]> {
  const admin = createAdminClient();
  const { data: reviews } = await admin
    .from("reviews")
    .select("user_id, rating, comment")
    .eq("status", "approved")
    .gte("rating", 4)
    .not("comment", "is", null)
    .order("rating", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  const withComment = (reviews ?? []).filter(
    (r): r is typeof r & { comment: string } => !!r.comment && r.comment.trim().length > 0,
  );
  if (withComment.length === 0) return [];

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name")
    .in(
      "id",
      withComment.map((r) => r.user_id),
    );
  const nameByUserId = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return withComment.map((r) => ({
    quote: r.comment.trim(),
    rating: r.rating,
    // Prénom seul : page publique sans compte, pas besoin du nom complet.
    author: nameByUserId.get(r.user_id)?.split(" ")[0] || "Utilisateur·rice Stageio",
  }));
}
