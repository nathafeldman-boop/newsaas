"use server";

import { revalidatePath } from "next/cache";
import { assertAdminSession } from "@/lib/admin/accessCode";
import { createAdminClient } from "@/lib/supabase/admin";

// Tâches du dashboard (11/12) : cocher, ajouter, supprimer, sans recharger la
// page (la liste se met à jour tout de suite à l'écran, voir TaskBoard).
export type Task = { id: number; day: string; assignee: string; title: string; detail: string | null; minutes: number | null; done_at: string | null };
type Res = { error: { message: string } | null };
type Db = {
  from: (t: string) => {
    update: (row: object) => { eq: (c: string, v: unknown) => PromiseLike<Res> };
    insert: (row: object) => { select: (c: string) => { single: () => PromiseLike<Res & { data: Task | null }> } };
    delete: () => { eq: (c: string, v: unknown) => PromiseLike<Res> };
  };
};
const db = () => createAdminClient() as unknown as Db;
const ASSIGNEES = ["nathan", "marceau", "claude"];
const COLUMNS = "id, day, assignee, title, detail, minutes, done_at";

export async function setTaskDoneAction(id: number, done: boolean): Promise<{ ok: boolean }> {
  await assertAdminSession();
  if (!Number.isInteger(id)) return { ok: false };
  const { error } = await db().from("admin_tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  if (error) console.error("setTaskDoneAction", error);
  revalidatePath("/admin/taches");
  return { ok: !error };
}

export async function addTaskAction(input: { day: string; assignee: string; title: string; detail?: string; minutes?: number | null }): Promise<{ task: Task | null }> {
  await assertAdminSession();
  const title = input.title.trim().slice(0, 200);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || !ASSIGNEES.includes(input.assignee) || !title) return { task: null };
  const minutes = input.minutes && input.minutes > 0 && input.minutes <= 600 ? Math.round(input.minutes) : null;
  const { data, error } = await db()
    .from("admin_tasks")
    .insert({ day: input.day, assignee: input.assignee, title, detail: input.detail?.trim().slice(0, 1000) || null, minutes, position: 1000 })
    .select(COLUMNS)
    .single();
  if (error) console.error("addTaskAction", error);
  revalidatePath("/admin/taches");
  return { task: data ?? null };
}

export async function deleteTaskAction(id: number): Promise<{ ok: boolean }> {
  await assertAdminSession();
  if (!Number.isInteger(id)) return { ok: false };
  const { error } = await db().from("admin_tasks").delete().eq("id", id);
  if (error) console.error("deleteTaskAction", error);
  revalidatePath("/admin/taches");
  return { ok: !error };
}
