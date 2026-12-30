"use server";

import { revalidatePath } from "next/cache";
import { isAdminEmail, requireAdmin, requireUser } from "@/lib/auth";
import { cleanSettings } from "@/lib/settings";
import { db } from "@/lib/supabase/server";

export async function saveLook(input) {
  const user = await requireUser("/profile");
  const { error } = await db().from("profiles").update({ settings: cleanSettings(input) }).eq("id", user.id);
  if (error) return { error: "Saved on this device only. We couldn't save it to your account." };
  return { ok: true };
}

export async function saveTextbook(input) {
  const user = await requireUser("/progress");
  const title = String(input?.title || "Textbook").trim().slice(0, 120);
  const chapters = (Array.isArray(input?.chapters) ? input.chapters : [])
    .slice(0, 80)
    .map((c) => ({ title: String(c?.title || "").trim().slice(0, 150), page: Number(c?.page) || null, done: false }))
    .filter((c) => c.title);
  if (!chapters.length) return { error: "Tick at least one chapter." };
  const { error } = await db().from("textbooks").insert({ user_id: user.id, title, chapters });
  if (error) return { error: "Couldn't save. The database update (005) may not be installed yet." };
  revalidatePath("/progress");
  return { ok: true };
}

async function ownBook(user, id) {
  const { data } = await db().from("textbooks").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  return data;
}

export async function toggleBookChapter(formData) {
  const user = await requireUser("/progress");
  const book = await ownBook(user, formData.get("bookId"));
  const i = Number(formData.get("index"));
  if (!book?.chapters[i]) return;
  book.chapters[i].done = !book.chapters[i].done;
  await db().from("textbooks").update({ chapters: book.chapters }).eq("id", book.id);
  revalidatePath("/progress");
}

export async function deleteBook(formData) {
  const user = await requireUser("/progress");
  await db().from("textbooks").delete().eq("id", formData.get("bookId")).eq("user_id", user.id);
  revalidatePath("/progress");
}

/* ---------- Admin ---------- */

export async function adminSetRole(formData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId"));
  const role = String(formData.get("role"));
  if (!["student", "teacher", "admin"].includes(role) || userId === admin.id) return;
  const { data: target } = await db().from("profiles").select("email").eq("id", userId).maybeSingle();
  if (!target || isAdminEmail(target.email)) return;
  const envAdmins = (process.env.ADMIN_EMAILS || "").split(",").filter((s) => s.trim()).length;
  const { error } = await db().rpc("set_user_role", { p_actor: admin.id, p_target: userId, p_role: role, p_env_admins: envAdmins });
  if (error) throw new Error(`Couldn't change the role: ${error.message}`);
  revalidatePath("/admin", "layout");
}

export async function adminApprove(formData) {
  await requireAdmin();
  await db().from("profiles").update({ approved: true }).eq("id", formData.get("userId"));
  revalidatePath("/admin", "layout");
}

export async function adminRequireApproval(formData) {
  await requireAdmin();
  const value = formData.get("value") === "true" ? "true" : "false";
  const { error } = await db().from("app_settings").upsert({ key: "require_approval", value });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  revalidatePath("/admin", "layout");
}
