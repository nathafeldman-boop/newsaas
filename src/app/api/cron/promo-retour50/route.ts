import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROMO50, planPromo50Salve, sendPromo50Batch, sendPromo50OneShotTest, sendPromo50Reminders } from "@/lib/campaigns/promo50";

// Email « retour du site, -50 % pendant 24 h » (21/12) : salves horaires, 9 h à 20 h (Paris), jusqu'au 22/12 à 20 h. En pause tant que PROMO50_PAUSED est vrai (lib/campaigns/promo50.ts).
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = Date.now();
  // Test unique vers un seul compte, avant la pause (voir PROMO50_ONE_SHOT_TEST) ; une erreur ici ne bloque pas la suite.
  const test = await sendPromo50OneShotTest(now).catch((e) => {
    console.error("promo50 test unique: erreur", e instanceof Error ? e.message : e);
    return "erreur" as const;
  });
  if (test !== "expire" && test !== "deja_envoye") console.log("promo50 test unique", test);
  const reminders = await sendPromo50Reminders(now);
  if (reminders.sent > 0 || reminders.failures.length > 0) console.log("promo-retour50 rappel", JSON.stringify({ sent: reminders.sent, failures: reminders.failures.length }));
  if (planPromo50Salve(now, 0).kind === "skipped") return NextResponse.json({ ...planPromo50Salve(now, 0), rappel: reminders.sent });
  const { count, error } = await createAdminClient()
    .from("user_events")
    .select("id", { count: "exact", head: true })
    .eq("event_type", PROMO50.event)
    .gte("created_at", new Date(now - PROMO50.gapMs).toISOString());
  if (error || count === null) {
    console.error("promo-retour50: base illisible, rien envoyé", error?.message);
    return NextResponse.json({ kind: "skipped", reason: "base_illisible" }, { status: 503 });
  }
  const plan = planPromo50Salve(now, count);
  if (plan.kind === "skipped") return NextResponse.json(plan);
  const result = await sendPromo50Batch(plan.size, now);
  console.log("promo-retour50", JSON.stringify(result.kind === "sent" ? { ...result, failures: result.failures.length } : result));
  return NextResponse.json(result);
}
