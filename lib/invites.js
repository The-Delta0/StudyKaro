import "server-only";
import { db } from "@/lib/supabase/server";

export async function teacherInvite() {
  const { data } = await db().from("app_settings").select("key, value").in("key", ["teacher_invite", "teacher_invite_active"]);
  const map = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  return { code: map.teacher_invite || null, active: map.teacher_invite_active !== "false" };
}

export function newCode(bytes = 8) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}
