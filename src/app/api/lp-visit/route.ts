import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { clientIp, deviceFromUserAgent, ipFingerprint, isBotUserAgent, parisDay, referrerHost } from "@/lib/analytics/lpVisit";

// Signal envoyé par la page d'accueil une fois affichée (LpVisitBeacon).
// Une seule ligne par personne et par jour : la base refuse le doublon
// (même IP, même navigateur ou même compte le même jour), on l'ignore.
export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent");
  if (isBotUserAgent(ua)) return new NextResponse(null, { status: 204 });
  const ip = clientIp(request.headers);
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!ip || !salt) return new NextResponse(null, { status: 204 });

  const body = (await request.json().catch(() => null)) as { referrer?: string } | null;
  const day = parisDay(Date.now());
  const ipHash = ipFingerprint(ip, day, salt);
  // Cookie visiteur posé par proxy.ts ; à défaut, l'empreinte de l'IP.
  const visitorId = request.cookies.get("sid")?.value?.slice(0, 64) || `ip:${ipHash}`;
  let userId: string | null = null;
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  // Table hors des types générés : client non typé.
  const admin = createAdminClient() as unknown as {
    from: (t: string) => { insert: (row: object) => PromiseLike<{ error: { code?: string; message: string } | null }> };
  };
  const { error } = await admin.from("lp_visits").insert({
    day,
    ip_hash: ipHash,
    visitor_id: visitorId,
    user_id: userId,
    utm_source: request.cookies.get("utm_source")?.value?.slice(0, 60) ?? null,
    referrer_host: referrerHost(body?.referrer),
    device: deviceFromUserAgent(ua),
  });
  // 23505 : déjà comptée aujourd'hui (IP, navigateur ou compte), c'est voulu.
  if (error && error.code !== "23505") console.error("lp-visit: insert failed", error.message);
  return new NextResponse(null, { status: 204 });
}
