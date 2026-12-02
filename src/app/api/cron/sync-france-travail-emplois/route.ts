import type { NextRequest } from "next/server";
import { handleEmploisSync } from "@/lib/franceTravail/emploisSync";

// CDI/CDD débutants (voir emploisSync.ts) : ?mode=fresh toutes les heures,
// passe complète par région chaque nuit, ?mode=seo (offres pour Google
// seulement) toutes les 2 h (voir vercel.json).
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("mode");
  // 28/11 : import SEO mis en pause (il saturait la base) ; relancé le 2/12
  // toutes les 2 h sur un cinquième des départements (voir emploisSync.ts).
  const mode = param === "fresh" || param === "seo" ? param : "full";
  return handleEmploisSync(request, mode);
}
