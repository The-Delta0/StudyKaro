import Link from "next/link";
import { notFound } from "next/navigation";
import { PencilLine } from "lucide-react";
import { requireSpace, requireUser } from "@/lib/auth";
import { folderPath, getFolder } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import QuizRunner from "@/components/QuizRunner";

export const dynamic = "force-dynamic";

export default async function QuizPage({ params }) {
  const { quizId } = await params;
  const user = await requireUser(`/quiz/${quizId}`);
  const { data: quiz } = await db().from("quizzes").select("*").eq("id", quizId).maybeSingle();
  if (!quiz) notFound();
  await requireSpace(user, quiz.space_id);
  const visible = quiz.status === "published" || (quiz.status === "personal" && quiz.created_by === user.id) || (quiz.status === "draft" && user.isTeacher);
  if (!visible) notFound();
  const folder = await getFolder(quiz.folder_id);
  const [path, { data: space }, { data: attempts }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", quiz.space_id).single(),
    db().from("quiz_attempts").select("score, total").eq("quiz_id", quiz.id).eq("user_id", user.id),
  ]);
  const best = attempts?.length ? Math.max(...attempts.map((a) => (a.total ? a.score / a.total : 0))) : null;
  // The browser only gets the questions and options — answers stay on the server until submit.
  const safe = { id: quiz.id, title: quiz.title, kind: quiz.kind, source: quiz.source, time_limit_min: quiz.time_limit_min, questions: (quiz.questions || []).map((q) => ({ type: q.type, prompt: q.prompt, options: q.options || [] })) };
  const back = `/c/${quiz.space_id}/f/${quiz.folder_id}?tab=${quiz.kind}`;

  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: space.name, href: `/c/${quiz.space_id}` }, ...path.map((f) => ({ label: f.name, href: `/c/${quiz.space_id}/f/${f.id}` })), { label: quiz.title }]} />
      {quiz.status === "draft" && (
        <p className="card mt-4 flex flex-wrap items-center gap-2 p-3 text-sm">Preview of a draft — students can't see it yet. <Link href={`/quiz/${quiz.id}/edit`} className="btn-ghost ml-auto"><PencilLine size={15} /> Edit</Link></p>
      )}
      <div className="mt-6">
        {safe.questions.length ? <QuizRunner quiz={safe} backHref={back} best={best} /> : <p className="card p-6 text-ink-soft">This quiz has no questions yet.</p>}
      </div>
    </Page>
  );
}
