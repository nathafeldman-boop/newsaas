"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";

// Réponse d'un abonné à la demande d'avis (12/12) : enregistrée, puis une
// tâche « Réponse d'un abonné » apparaît pour Nathan dans le dashboard.
type Row = { id: string; first_name: string | null; answered_at: string | null };
type Db = {
  from: (t: string) => {
    select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: Row | null }> } };
    update: (row: object) => { eq: (c: string, v: string) => PromiseLike<{ error: { message: string } | null }> };
    insert: (row: object) => PromiseLike<{ error: { message: string } | null }>;
  };
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const parisDay = (t: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);

export async function submitFeedbackAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!UUID_RE.test(token)) redirect("/");
  const whyPaid = String(formData.get("why_paid") ?? "").trim().slice(0, 2000);
  const almostLeft = String(formData.get("almost_left") ?? "").trim().slice(0, 2000);
  const canQuote = formData.get("can_quote") === "on";
  if (!whyPaid && !almostLeft) redirect(`/avis/${token}?vide=1`);

  const db = createAdminClient() as unknown as Db;
  const { data: row } = await db.from("customer_feedback").select("id, first_name, answered_at").eq("token", token).maybeSingle();
  if (!row) redirect("/");
  const now = new Date();
  const { error } = await db
    .from("customer_feedback")
    .update({ why_paid: whyPaid || null, almost_left: almostLeft || null, can_quote: canQuote, answered_at: now.toISOString() })
    .eq("id", row.id);
  if (error) {
    console.error("submitFeedbackAction", error);
    redirect(`/avis/${token}?erreur=1`);
  }
  const who = row.first_name || "un abonné";
  const { error: taskError } = await db.from("admin_tasks").insert({
    day: parisDay(now.getTime()),
    assignee: "nathan",
    position: 0,
    minutes: 5,
    title: `Réponse d'abonné : ${who}${row.answered_at ? " (réponse modifiée)" : ""}`,
    detail: `Pourquoi il a payé : ${whyPaid || "—"}\nCe qui a failli le faire partir : ${almostLeft || "—"}\n${canQuote ? "Accepte d'être cité avec son prénom." : "Ne veut pas être cité."}`,
  });
  if (taskError) console.error("submitFeedbackAction: tâche", taskError);
  redirect(`/avis/${token}?merci=1`);
}
