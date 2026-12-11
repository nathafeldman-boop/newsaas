"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdminSession } from "@/lib/admin/accessCode";
import { createAdminClient } from "@/lib/supabase/admin";

// Tâches du dashboard (11/12) : cocher, ajouter, supprimer.
type Db = {
  from: (t: string) => {
    update: (row: object) => { eq: (c: string, v: unknown) => PromiseLike<{ error: { message: string } | null }> };
    insert: (row: object) => PromiseLike<{ error: { message: string } | null }>;
    delete: () => { eq: (c: string, v: unknown) => PromiseLike<{ error: { message: string } | null }> };
  };
};
const db = () => createAdminClient() as unknown as Db;
const ASSIGNEES = ["nathan", "marceau", "claude"];

function back(day: string) {
  revalidatePath("/admin/taches");
  redirect(`/admin/taches?d=${day}`);
}

export async function toggleTaskAction(formData: FormData) {
  await assertAdminSession();
  const id = Number(formData.get("id"));
  const day = String(formData.get("day") ?? "");
  const done = formData.get("done") === "1";
  if (!Number.isInteger(id)) return;
  const { error } = await db().from("admin_tasks").update({ done_at: done ? null : new Date().toISOString() }).eq("id", id);
  if (error) console.error("toggleTaskAction", error);
  back(day);
}

export async function addTaskAction(formData: FormData) {
  await assertAdminSession();
  const day = String(formData.get("day") ?? "");
  const assignee = String(formData.get("assignee") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const detail = String(formData.get("detail") ?? "").trim().slice(0, 1000) || null;
  const minutes = Number(formData.get("minutes")) || null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !ASSIGNEES.includes(assignee) || !title) back(day);
  const { error } = await db().from("admin_tasks").insert({ day, assignee, title, detail, minutes, position: 1000 });
  if (error) console.error("addTaskAction", error);
  back(day);
}

export async function deleteTaskAction(formData: FormData) {
  await assertAdminSession();
  const id = Number(formData.get("id"));
  const day = String(formData.get("day") ?? "");
  if (Number.isInteger(id)) {
    const { error } = await db().from("admin_tasks").delete().eq("id", id);
    if (error) console.error("deleteTaskAction", error);
  }
  back(day);
}
