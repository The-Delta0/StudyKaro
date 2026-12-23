import "server-only";
import { db } from "@/lib/supabase/server";
import { today } from "@/lib/data";

/*
 * Daily AI limits per plan. Everything is free for now; a paid plan only needs
 * profiles.plan = 'premium' and, if wanted, folders.premium = true on chapters to lock.
 */
export const LIMITS = {
  free: { tutor: 30, practice: 6, quizDraft: 0 },
  premium: { tutor: 300, practice: 60, quizDraft: 0 },
  teacher: { tutor: 150, practice: 40, quizDraft: 40 },
};

export const limitsFor = (user) => (user.isTeacher ? LIMITS.teacher : LIMITS[user.plan] || LIMITS.free);

// Counts one use of an AI feature; false when today's allowance is used up.
export async function useAi(user, kind) {
  const limit = limitsFor(user)[kind] ?? 0;
  if (limit <= 0) return false;
  const { data, error } = await db().rpc("bump_ai_usage", { p_user: user.id, p_kind: kind, p_day: today(), p_limit: limit });
  if (error) throw new Error(error.message);
  return data !== null;
}

// Premium-only chapters — not used yet, ready for when a paid plan exists.
export const canOpen = (user, folder) => !folder?.premium || user.isTeacher || user.plan === "premium";
