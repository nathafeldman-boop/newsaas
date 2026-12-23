import type { NextRequest } from "next/server";
import { handleEmploisSync } from "@/lib/franceTravail/emploisSync";

// CDI/CDD débutants (voir emploisSync.ts) : ?mode=fresh toutes les heures,
// passe complète par région chaque nuit, ?mode=seo (offres pour Google
// seulement) toutes les 6 h (voir vercel.json).
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("mode");
  // 28/11 : import SEO mis en pause (il saturait la base) ; relancé le 2/12
  // sur un cinquième des départements, repris à petite dose le 23/12 (voir
  // emploisSync.ts).
  const mode = param === "fresh" || param === "seo" ? param : "full";
  return handleEmploisSync(request, mode);
}
