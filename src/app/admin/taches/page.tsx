import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/accessCode";
import { nowMs } from "@/lib/admin/cockpit/load";
import { createAdminClient } from "@/lib/supabase/admin";
import { TaskBoard } from "@/components/admin/TaskBoard";
import type { Task } from "@/app/admin/taches/actions";

// Tâches (11/12, Nathan : « une liste de tâches pour moi et Marceau », jour
// par jour, « ultra interactive »). Marceau travaille surtout sur l'autre
// SaaS : ses tâches font 20 à 30 min, depuis son ordinateur.
const parisDay = (t: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const label = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const today = parisDay(nowMs());
  const admin = createAdminClient() as unknown as {
    from: (t: string) => {
      select: (c: string) => {
        eq: (c: string, v: string) => { order: (c: string) => { order: (c: string) => PromiseLike<{ data: Task[] | null; error: { message: string } | null }> } };
        gte: (c: string, v: string) => { order: (c: string) => { limit: (n: number) => PromiseLike<{ data: { day: string }[] | null }> } };
      };
    };
  };
  // Sans jour choisi : aujourd'hui, ou le prochain jour qui a des tâches si
  // aujourd'hui est vide (11/12 : les tâches du lendemain n'apparaissaient pas).
  let day = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  if (!sp.d) {
    const { data: next } = await admin.from("admin_tasks").select("day").gte("day", today).order("day").limit(1);
    if (next?.[0]?.day) day = next[0].day;
  }
  const { data, error } = await admin.from("admin_tasks").select("id, day, assignee, title, detail, minutes, done_at").eq("day", day).order("position").order("id");
  const title = label(day);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Tâches</h1>
          <p style={{ margin: "2px 0 0", fontSize: 13.5, color: "var(--color-neutral-600)" }}>
            {title.charAt(0).toUpperCase() + title.slice(1)}
            {day === today ? " · aujourd'hui" : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <Link href={`/admin/taches?d=${shift(day, -1)}`} className="btn btn-secondary" style={{ fontSize: 13, padding: "6px 12px" }}>
            ← Veille
          </Link>
          {day !== today && (
            <Link href="/admin/taches" className="btn btn-secondary" style={{ fontSize: 13, padding: "6px 12px" }}>
              Aujourd&apos;hui
            </Link>
          )}
          <Link href={`/admin/taches?d=${shift(day, 1)}`} className="btn btn-secondary" style={{ fontSize: 13, padding: "6px 12px" }}>
            Lendemain →
          </Link>
        </div>
      </div>
      {error ? <p style={{ color: "#e05a4f", fontSize: 13 }}>Lecture impossible : {error.message}</p> : <TaskBoard key={day} day={day} initial={data ?? []} />}
    </div>
  );
}
