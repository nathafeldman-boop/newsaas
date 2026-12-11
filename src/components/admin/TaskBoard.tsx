"use client";

import { useRef, useState, useTransition } from "react";
import { addTaskAction, deleteTaskAction, setTaskDoneAction, type Task } from "@/app/admin/taches/actions";

// Liste de tâches interactive (11/12) : on coche, on ajoute, on supprime, et
// l'écran change tout de suite ; l'enregistrement suit en arrière-plan (si
// l'enregistrement échoue, la tâche revient à son état d'avant).
const PEOPLE = [
  { key: "nathan", label: "Nathan" },
  { key: "marceau", label: "Marceau" },
  { key: "claude", label: "Claude" },
];

function Bar({ done, total }: { done: number; total: number }) {
  const ratio = total ? done / total : 0;
  return (
    <div style={{ height: 8, borderRadius: 99, background: "var(--color-neutral-200)", overflow: "hidden" }}>
      <div style={{ width: `${ratio * 100}%`, height: "100%", background: "var(--color-accent)", transition: "width .35s ease" }} />
    </div>
  );
}

export function TaskBoard({ day, initial }: { day: string; initial: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [, startTransition] = useTransition();
  const [failed, setFailed] = useState<string | null>(null);
  const tempId = useRef(0);

  const toggle = (t: Task) => {
    if (t.id < 0) return;
    const done = !t.done_at;
    const before = t.done_at;
    setFailed(null);
    setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, done_at: done ? "maintenant" : null } : x)));
    startTransition(async () => {
      const { ok } = await setTaskDoneAction(t.id, done);
      if (!ok) {
        setTasks((all) => all.map((x) => (x.id === t.id ? { ...x, done_at: before } : x)));
        setFailed("Enregistrement impossible, réessaie.");
      }
    });
  };

  const remove = (t: Task) => {
    if (t.id < 0) return;
    setTasks((all) => all.filter((x) => x.id !== t.id));
    startTransition(async () => {
      const { ok } = await deleteTaskAction(t.id);
      if (!ok) {
        setTasks((all) => [...all, t]);
        setFailed("Suppression impossible, réessaie.");
      }
    });
  };

  const add = (assignee: string, title: string, minutes: number | null) => {
    const temp: Task = { id: --tempId.current, day, assignee, title, detail: null, minutes, done_at: null };
    setTasks((all) => [...all, temp]);
    startTransition(async () => {
      const { task } = await addTaskAction({ day, assignee, title, minutes });
      setTasks((all) => (task ? all.map((x) => (x.id === temp.id ? task : x)) : all.filter((x) => x.id !== temp.id)));
      if (!task) setFailed("Ajout impossible, réessaie.");
    });
  };

  const doneAll = tasks.filter((t) => t.done_at).length;

  return (
    <div>
      <div className="card" style={{ padding: "14px 16px", marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8, gap: 8 }}>
          <strong style={{ fontSize: 15 }}>
            {tasks.length > 0 && doneAll === tasks.length ? "Tout est fait. Bien joué." : `${doneAll} / ${tasks.length} tâches faites`}
          </strong>
          <span style={{ fontSize: 13, color: "var(--color-neutral-600)" }}>{tasks.length ? Math.round((doneAll / tasks.length) * 100) : 0} %</span>
        </div>
        <Bar done={doneAll} total={tasks.length} />
      </div>
      {failed && (
        <p role="alert" style={{ color: "#e05a4f", fontSize: 13, margin: "0 0 12px" }}>
          {failed}
        </p>
      )}

      <div className="task-columns">
        {PEOPLE.map((p) => {
          const mine = tasks.filter((t) => t.assignee === p.key).sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at));
          const done = mine.filter((t) => t.done_at).length;
          const left = mine.filter((t) => !t.done_at).reduce((s, t) => s + (t.minutes ?? 0), 0);
          return (
            <section key={p.key} className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: 16 }}>{p.label}</h2>
                  <span style={{ fontSize: 12.5, color: "var(--color-neutral-600)" }}>
                    {done}/{mine.length}
                    {left ? ` · ${left} min restantes` : ""}
                  </span>
                </div>
                <div style={{ marginTop: 6 }}>
                  <Bar done={done} total={mine.length} />
                </div>
              </div>

              {mine.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "flex-start",
                    padding: "8px 8px",
                    borderRadius: 10,
                    background: t.done_at ? "transparent" : "var(--card-hover, rgba(255,255,255,0.03))",
                    opacity: t.done_at ? 0.5 : 1,
                    transition: "opacity .2s ease",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggle(t)}
                    aria-label={t.done_at ? `Remettre à faire : ${t.title}` : `Marquer comme faite : ${t.title}`}
                    aria-pressed={!!t.done_at}
                    style={{
                      flex: "0 0 auto",
                      width: 24,
                      height: 24,
                      marginTop: 1,
                      borderRadius: 7,
                      border: "2px solid var(--color-accent)",
                      background: t.done_at ? "var(--color-accent)" : "transparent",
                      color: "#fff",
                      fontWeight: 800,
                      cursor: "pointer",
                      transition: "background .15s ease, transform .1s ease",
                    }}
                  >
                    {t.done_at ? "✓" : ""}
                  </button>
                  <div style={{ flex: 1, minWidth: 0, cursor: t.detail ? "pointer" : "default" }} onClick={() => t.detail && setOpen((o) => ({ ...o, [t.id]: !o[t.id] }))}>
                    <p style={{ margin: 0, fontWeight: 650, fontSize: 14, lineHeight: 1.35, textDecoration: t.done_at ? "line-through" : "none" }}>
                      {t.title}
                      {t.minutes ? <span style={{ fontWeight: 500, color: "var(--color-neutral-500)", fontSize: 12.5 }}> · {t.minutes} min</span> : null}
                    </p>
                    {t.detail && (
                      <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--color-neutral-600)", whiteSpace: "pre-line" }}>
                        {open[t.id] ? t.detail : `${t.detail.slice(0, 70)}${t.detail.length > 70 ? "… (voir)" : ""}`}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(t)}
                    aria-label={`Supprimer : ${t.title}`}
                    style={{ flex: "0 0 auto", background: "none", border: 0, color: "var(--color-neutral-500)", cursor: "pointer", fontSize: 18, lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              ))}
              {mine.length === 0 && <p style={{ margin: 0, fontSize: 13, color: "var(--color-neutral-500)" }}>Rien pour ce jour.</p>}

              <AddRow onAdd={(title, minutes) => add(p.key, title, minutes)} />
            </section>
          );
        })}
      </div>
    </div>
  );
}

function AddRow({ onAdd }: { onAdd: (title: string, minutes: number | null) => void }) {
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        onAdd(title.trim(), Number(minutes) || null);
        setTitle("");
        setMinutes("");
      }}
      style={{ display: "flex", gap: 6, marginTop: 2 }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="+ Ajouter une tâche" maxLength={200} className="input" style={{ flex: 1, minWidth: 0, fontSize: 13 }} />
      <input value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="min" inputMode="numeric" className="input" style={{ width: 56, fontSize: 13 }} aria-label="Durée en minutes" />
    </form>
  );
}
