"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSpace, requireTeacher, requireUser } from "@/lib/auth";
import { chapterContext, getFolder } from "@/lib/data";
import { cleanQuestions, writeQuiz } from "@/lib/gemini";
import { useAi } from "@/lib/plans";
import { markStudyDay } from "@/lib/progress";
import { db } from "@/lib/supabase/server";

const clean = (value, max = 120) => String(value || "").trim().replace(/\s+/g, " ").slice(0, max);

async function quizFor(user, quizId) {
  const { data: quiz } = await db().from("quizzes").select("*").eq("id", quizId).maybeSingle();
  if (!quiz) throw new Error("Quiz not found");
  await requireSpace(user, quiz.space_id);
  return quiz;
}

/* ---------- Teachers ---------- */

export async function createQuiz(formData) {
  const user = await requireTeacher();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) throw new Error("Chapter not found");
  await requireSpace(user, folder.space_id);
  const kind = formData.get("kind") === "test" ? "test" : "practice";
  const mode = formData.get("mode") === "ai" ? "ai" : "blank";
  let questions = [];
  if (mode === "ai") {
    if (!(await useAi(user, "quizDraft"))) return { error: "You've used today's AI quiz drafts. Try again tomorrow." };
    try {
      const ctx = await chapterContext(folder);
      questions = await writeQuiz({ ...ctx, count: Math.min(20, Math.max(3, Number(formData.get("count")) || 10)) });
    } catch {
      return { error: "The AI is busy right now. Try again in a minute, or start a blank quiz." };
    }
  }
  const { data, error } = await db()
    .from("quizzes")
    .insert({
      space_id: folder.space_id,
      folder_id: folder.id,
      title: `${folder.name} — ${kind === "test" ? "Test" : "Practice"}`,
      kind,
      source: mode === "ai" ? "ai" : "teacher",
      status: "draft",
      time_limit_min: kind === "test" ? 20 : null,
      questions,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  redirect(`/quiz/${data.id}/edit`);
}

export async function saveQuiz(quizId, input) {
  const user = await requireTeacher();
  const quiz = await quizFor(user, quizId);
  if (quiz.status === "personal") throw new Error("Not allowed");
  const questions = cleanQuestions(input.questions);
  const limit = Number(input.time_limit_min);
  const status = input.publish === true ? "published" : input.publish === false ? "draft" : quiz.status;
  if (status === "published" && !questions.length) return { error: "Add at least one question before publishing." };
  const { error } = await db()
    .from("quizzes")
    .update({
      title: clean(input.title, 120) || quiz.title,
      kind: input.kind === "test" ? "test" : "practice",
      time_limit_min: limit > 0 ? Math.min(240, Math.round(limit)) : null,
      questions,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", quiz.id);
  if (error) return { error: error.message };
  revalidatePath(`/c/${quiz.space_id}/f/${quiz.folder_id}`);
  return { ok: true, status, count: questions.length };
}

export async function draftMoreQuestions(quizId, count = 5, existing = []) {
  const user = await requireTeacher();
  const quiz = await quizFor(user, quizId);
  if (!(await useAi(user, "quizDraft"))) return { error: "You've used today's AI quiz drafts. Try again tomorrow." };
  try {
    const folder = await getFolder(quiz.folder_id);
    const ctx = await chapterContext(folder);
    return { questions: await writeQuiz({ ...ctx, count: Math.min(10, Math.max(1, count)), avoid: existing.map((q) => String(q).slice(0, 120)) }) };
  } catch {
    return { error: "The AI is busy right now. Try again in a minute." };
  }
}

export async function deleteQuiz(formData) {
  const user = await requireUser();
  const quiz = await quizFor(user, formData.get("quizId"));
  if (!user.isTeacher && !(quiz.status === "personal" && quiz.created_by === user.id)) throw new Error("Not allowed");
  await db().from("quizzes").delete().eq("id", quiz.id);
  revalidatePath(`/c/${quiz.space_id}`, "layout");
  redirect(`/c/${quiz.space_id}/f/${quiz.folder_id}?tab=${quiz.kind}`);
}

/* ---------- Students ---------- */

// A fresh AI practice set just for this student, from the chapter's own materials.
export async function startPractice(formData) {
  const user = await requireUser();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) throw new Error("Chapter not found");
  await requireSpace(user, folder.space_id);
  if (!(await useAi(user, "practice"))) return { error: "You've done all of today's AI practice sets — come back tomorrow, or try your teacher's quizzes." };
  let questions = [];
  try {
    const ctx = await chapterContext(folder);
    const { data: old } = await db().from("quizzes").select("questions").eq("folder_id", folder.id).eq("created_by", user.id).eq("status", "personal").order("created_at", { ascending: false }).limit(3);
    const avoid = (old || []).flatMap((q) => (q.questions || []).map((x) => x.prompt));
    questions = await writeQuiz({ ...ctx, count: 6, avoid });
  } catch {
    questions = [];
  }
  if (!questions.length) return { error: "The AI couldn't write questions right now. Try again in a minute." };
  const { data, error } = await db()
    .from("quizzes")
    .insert({ space_id: folder.space_id, folder_id: folder.id, title: `Quick practice · ${folder.name}`, kind: "practice", source: "ai", status: "personal", questions, created_by: user.id })
    .select("id")
    .single();
  if (error) return { error: error.message };
  redirect(`/quiz/${data.id}`);
}

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.\-/ ]/g, " ").replace(/\s+/g, " ").trim();
function shortCorrect(given, accepted) {
  const g = norm(given);
  if (!g) return false;
  return accepted.some((a) => {
    const n = norm(a);
    if (n === g) return true;
    const x = parseFloat(g.replace(/[^0-9.\-]/g, "")), y = parseFloat(n.replace(/[^0-9.\-]/g, ""));
    if (/^-?[0-9.]+/.test(g) && Number.isFinite(x) && Number.isFinite(y)) return Math.abs(x - y) <= Math.max(1e-6, Math.abs(y) * 0.01);
    return n.length > 3 && (g.replace(/ /g, "") === n.replace(/ /g, "") || (g.endsWith("s") && g.slice(0, -1) === n));
  });
}

export async function submitAttempt(quizId, answers, startedAt) {
  const user = await requireUser();
  const quiz = await quizFor(user, quizId);
  const visible = quiz.status === "published" || (quiz.status === "personal" && quiz.created_by === user.id) || user.isTeacher;
  if (!visible) throw new Error("Quiz not found");
  const results = quiz.questions.map((q, i) => {
    const given = Array.isArray(answers) ? answers[i] : null;
    const correct = q.type === "short" ? shortCorrect(given, q.accepted || []) : Number(given) === q.answer && given !== null && given !== "";
    return { correct, answer: q.type === "short" ? (q.accepted || [])[0] : q.answer, explanation: q.explanation };
  });
  const score = results.filter((r) => r.correct).length;
  const start = new Date(startedAt);
  await db().from("quiz_attempts").insert({
    quiz_id: quiz.id,
    user_id: user.id,
    score,
    total: results.length,
    answers: Array.isArray(answers) ? answers.slice(0, 60).map((a) => (typeof a === "string" ? a.slice(0, 200) : a)) : [],
    started_at: Number.isNaN(start.getTime()) ? new Date().toISOString() : start.toISOString(),
  });
  await markStudyDay(user.id);
  revalidatePath("/", "layout");
  return { score, total: results.length, results };
}
