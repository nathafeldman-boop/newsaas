import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readServiceAccount } from "@/lib/seo/googleIndexing";
import { dailyTotals, weeklyComparison } from "@/lib/seo/seoLoop";
import { buildSeoReport, SEO_REPORT_FAILED } from "@/lib/seo/seoReport";

// Retour SEO tout seul tous les 2 jours (vercel.json, 5 h 30 UTC les jours
// impairs) : une tâche « Retour SEO » dans le dashboard de Nathan. Pas de
// modèle d'IA : des règles fixes (lib/seo/seoReport.ts), donc aucun token.
export const maxDuration = 60;

type Db = {
  from: (t: string) => {
    select: (c: string) => { eq: (c: string, v: string) => { like: (c: string, v: string) => { limit: (n: number) => PromiseLike<{ data: { id: number }[] | null }> } } };
    insert: (row: object | object[]) => PromiseLike<{ error: { message: string } | null }>;
  };
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = Date.now();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const label = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(now);

  let report;
  try {
    const account = readServiceAccount();
    if (!account) throw new Error("compte Google non configuré");
    const [days, weekly] = await Promise.all([dailyTotals(account, 9, now), weeklyComparison(account, now)]);
    report = buildSeoReport(days, weekly.rows, label);
  } catch (e) {
    console.error("seo-retour:", e instanceof Error ? e.message : e);
    report = SEO_REPORT_FAILED(label, e instanceof Error ? e.message : "erreur");
  }

  const db = createAdminClient() as unknown as Db;
  // Une seule tâche par jour, même si la route est rappelée.
  const { data: existing } = await db.from("admin_tasks").select("id").eq("day", day).like("title", "Retour SEO%").limit(1);
  if (existing?.length) return NextResponse.json({ skipped: "déjà fait aujourd'hui" });
  // Deux lignes : une pour Nathan (à lire), une pour Claude (à traiter à sa
  // prochaine session, sans rien publier avant le « lance » de Nathan).
  const { error } = await db.from("admin_tasks").insert([
    { day, assignee: "nathan", position: 0, minutes: 5, title: report.title, detail: report.detail },
    { day, assignee: "claude", position: 0, minutes: null, title: `À traiter : ${report.title}`, detail: report.detail.replace(/\nRéponds « lance »[^\n]*$/, "") },
  ]);
  if (error) {
    console.error("seo-retour: tâche non créée", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, title: report.title });
}
