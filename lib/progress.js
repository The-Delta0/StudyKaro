import "server-only";
import { db } from "@/lib/supabase/server";
import { today } from "@/lib/data";

// Any learning action today keeps the streak alive.
export async function markStudyDay(userId) {
  await db().from("study_days").upsert({ user_id: userId, day: today() }, { onConflict: "user_id,day", ignoreDuplicates: true });
}

export async function streak(userId) {
  const { data } = await db().from("study_days").select("day").eq("user_id", userId).order("day", { ascending: false }).limit(400);
  const days = new Set((data || []).map((d) => d.day));
  const step = (iso, n) => {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  let day = today();
  if (!days.has(day)) day = step(day, -1); // today not studied yet: the streak still counts until midnight
  let n = 0;
  while (days.has(day)) {
    n++;
    day = step(day, -1);
  }
  return { current: n, studiedToday: days.has(today()), total: days.size };
}

/*
 * Progress for a set of chapters: share of approved materials the user finished,
 * plus their best score on the chapter's quizzes.
 */
export async function chapterProgress(userId, chapterIds) {
  const out = Object.fromEntries(chapterIds.map((id) => [id, { total: 0, done: 0, pct: 0, best: null, quizzes: 0 }]));
  if (!chapterIds.length) return out;
  const [{ data: files }, { data: quizzes }] = await Promise.all([
    db().from("files").select("id, folder_id").in("folder_id", chapterIds).eq("status", "approved"),
    db().from("quizzes").select("id, folder_id").in("folder_id", chapterIds).eq("status", "published"),
  ]);
  const fileIds = (files || []).map((f) => f.id);
  const quizIds = (quizzes || []).map((q) => q.id);
  const [{ data: done }, { data: attempts }] = await Promise.all([
    fileIds.length ? db().from("completions").select("file_id").eq("user_id", userId).in("file_id", fileIds) : { data: [] },
    quizIds.length ? db().from("quiz_attempts").select("quiz_id, score, total").eq("user_id", userId).in("quiz_id", quizIds) : { data: [] },
  ]);
  const doneSet = new Set((done || []).map((d) => d.file_id));
  (files || []).forEach((f) => {
    out[f.folder_id].total++;
    if (doneSet.has(f.id)) out[f.folder_id].done++;
  });
  const quizFolder = Object.fromEntries((quizzes || []).map((q) => [q.id, q.folder_id]));
  const bestPerQuiz = {};
  (attempts || []).forEach((a) => {
    const pct = a.total ? a.score / a.total : 0;
    bestPerQuiz[a.quiz_id] = Math.max(bestPerQuiz[a.quiz_id] ?? 0, pct);
  });
  (quizzes || []).forEach((q) => {
    out[q.folder_id].quizzes++;
    out[q.folder_id].total++;
    if (bestPerQuiz[q.id] !== undefined) {
      out[q.folder_id].done++;
      out[q.folder_id].best = Math.max(out[q.folder_id].best ?? 0, bestPerQuiz[q.id]);
    }
  });
  Object.values(out).forEach((p) => (p.pct = p.total ? Math.round((p.done / p.total) * 100) : 0));
  return out;
}

// All chapter folders under a subject (any depth).
export async function chaptersUnder(spaceId, subjectIds) {
  const { data } = await db().from("folders").select("id, name, parent_id, kind, position").eq("space_id", spaceId);
  const all = data || [];
  const rootOf = {};
  const byId = Object.fromEntries(all.map((f) => [f.id, f]));
  all.forEach((f) => {
    let cur = f;
    for (let i = 0; i < 10 && cur.parent_id && byId[cur.parent_id]; i++) cur = byId[cur.parent_id];
    rootOf[f.id] = cur.id;
  });
  const result = Object.fromEntries(subjectIds.map((id) => [id, []]));
  all.forEach((f) => {
    if (f.kind === "chapter" && result[rootOf[f.id]]) result[rootOf[f.id]].push(f);
  });
  return result;
}

// Roll chapter progress up to subjects.
export function rollUp(chapters, progress) {
  let total = 0, done = 0;
  chapters.forEach((c) => {
    total += progress[c.id]?.total || 0;
    done += progress[c.id]?.done || 0;
  });
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}
