import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROMO20, planPromo20Salve, sendPromo20Batch } from "@/lib/campaigns/promo20";

// Email « -20 % pendant 48 h » (12/12) en salves de 500 par heure, de 9 h à
// 20 h (heure de Paris), jusqu'à ce que tous les comptes éligibles l'aient
// reçu (voir lib/campaigns/promo20.ts). Une fois fini, chaque passage ne lit
// rien d'autre que ce comptage et s'arrête.
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = Date.now();
  const window = planPromo20Salve(now, 0);
  if (window.kind === "skipped") return NextResponse.json(window);

  const { count, error } = await createAdminClient()
    .from("user_events")
    .select("id", { count: "exact", head: true })
    .eq("event_type", PROMO20.event)
    .gte("created_at", new Date(now - PROMO20.gapMs).toISOString());
  if (error || count === null) {
    console.error("promo-stage20: base illisible, rien envoyé", error?.message);
    return NextResponse.json({ kind: "skipped", reason: "base_illisible" }, { status: 503 });
  }
  const plan = planPromo20Salve(now, count);
  if (plan.kind === "skipped") return NextResponse.json(plan);

  const result = await sendPromo20Batch(plan.size, now);
  console.log("promo-stage20", JSON.stringify(result.kind === "sent" ? { ...result, failures: result.failures.length } : result));
  return NextResponse.json(result);
}
