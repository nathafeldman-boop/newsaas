import Link from "next/link";
import { Section } from "@/components/admin/cockpit/Kpi";
import { requireAdminPage } from "@/lib/admin/accessCode";
import { nowMs } from "@/lib/admin/cockpit/load";
import { createAdminClient } from "@/lib/supabase/admin";
import { addTaskAction, deleteTaskAction, toggleTaskAction } from "@/app/admin/taches/actions";

// Tâches (11/12, Nathan : « une liste de tâches pour moi et Marceau », jour
// par jour). Marceau travaille surtout sur l'autre SaaS : ses tâches font 20 à
// 30 min et se font depuis son ordinateur entre deux réponses aux créateurs.
type Task = { id: number; day: string; assignee: string; title: string; detail: string | null; minutes: number | null; done_at: string | null };

const PEOPLE = [
  { key: "nathan", label: "Nathan" },
  { key: "marceau", label: "Marceau" },
  { key: "claude", label: "Claude (préparé pour vous)" },
];

const parisDay = (t: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const label = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const today = parisDay(nowMs());
  const day = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  const admin = createAdminClient() as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => { order: (c: string) => { order: (c: string) => PromiseLike<{ data: Task[] | null; error: { message: string } | null }> } } } };
  };
  const { data, error } = await admin.from("admin_tasks").select("id, day, assignee, title, detail, minutes, done_at").eq("day", day).order("position").order("id");
  const tasks = data ?? [];
  const done = tasks.filter((t) => t.done_at).length;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 4px" }}>Tâches</h1>
        <div style={{ display: "flex", gap: 10, fontSize: 13 }}>
          <Link href={`/admin/taches?d=${shift(day, -1)}`}>← Veille</Link>
          {day !== today && <Link href="/admin/taches">Aujourd&apos;hui</Link>}
          <Link href={`/admin/taches?d=${shift(day, 1)}`}>Lendemain →</Link>
        </div>
      </div>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--color-neutral-600)" }}>
        {label(day).charAt(0).toUpperCase() + label(day).slice(1)} · {done} / {tasks.length} faite{done > 1 ? "s" : ""}
      </p>
      {error && <p style={{ color: "#c0392b", fontSize: 13 }}>Lecture impossible : {error.message}</p>}

      {PEOPLE.map((p) => {
        const mine = tasks.filter((t) => t.assignee === p.key);
        const mins = mine.filter((t) => !t.done_at).reduce((s, t) => s + (t.minutes ?? 0), 0);
        return (
          <Section key={p.key} title={p.label} subtitle={mine.length ? `${mine.length} tâche${mine.length > 1 ? "s" : ""}${mins ? ` · environ ${mins} min restantes` : ""}` : "Rien pour ce jour."}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {mine.map((t) => (
                <div key={t.id} className="card" style={{ padding: "10px 12px", display: "flex", gap: 10, alignItems: "flex-start", opacity: t.done_at ? 0.55 : 1 }}>
                  <form action={toggleTaskAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="day" value={day} />
                    <input type="hidden" name="done" value={t.done_at ? "1" : "0"} />
                    <button
                      type="submit"
                      aria-label={t.done_at ? "Marquer à faire" : "Marquer comme faite"}
                      style={{ width: 22, height: 22, borderRadius: 6, border: "2px solid var(--color-accent)", background: t.done_at ? "var(--color-accent)" : "transparent", color: "#fff", fontSize: 14, lineHeight: "16px", cursor: "pointer", marginTop: 1 }}
                    >
                      {t.done_at ? "✓" : ""}
                    </button>
                  </form>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 14, textDecoration: t.done_at ? "line-through" : "none" }}>
                      {t.title}
                      {t.minutes ? <span style={{ fontWeight: 500, color: "var(--color-neutral-500)", fontSize: 12.5 }}> · {t.minutes} min</span> : null}
                    </p>
                    {t.detail && <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--color-neutral-600)", whiteSpace: "pre-line" }}>{t.detail}</p>}
                  </div>
                  <form action={deleteTaskAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="day" value={day} />
                    <button type="submit" aria-label="Supprimer la tâche" style={{ background: "none", border: 0, color: "var(--color-neutral-500)", cursor: "pointer", fontSize: 16 }}>
                      ×
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </Section>
        );
      })}

      <Section title="Ajouter une tâche">
        <form action={addTaskAction} style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 560 }}>
          <input type="hidden" name="day" value={day} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select name="assignee" defaultValue="nathan" className="input" style={{ flex: "0 0 auto" }}>
              {PEOPLE.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.key === "claude" ? "Claude" : p.label}
                </option>
              ))}
            </select>
            <input name="minutes" type="number" min={1} max={600} placeholder="Minutes" className="input" style={{ width: 100 }} />
          </div>
          <input name="title" required maxLength={200} placeholder="Tâche" className="input" />
          <textarea name="detail" maxLength={1000} rows={2} placeholder="Détail (facultatif)" className="input" />
          <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>
            Ajouter
          </button>
        </form>
      </Section>
    </div>
  );
}
