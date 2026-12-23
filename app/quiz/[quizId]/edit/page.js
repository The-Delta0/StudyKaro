import { notFound } from "next/navigation";
import { requireSpace, requireUser } from "@/lib/auth";
import { folderPath, getFolder } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { deleteQuiz } from "@/app/quiz-actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import QuizEditor from "@/components/QuizEditor";

export const dynamic = "force-dynamic";

export default async function EditQuizPage({ params }) {
  const { quizId } = await params;
  const user = await requireUser(`/quiz/${quizId}/edit`);
  if (!user.isTeacher) notFound();
  const { data: quiz } = await db().from("quizzes").select("*").eq("id", quizId).maybeSingle();
  if (!quiz || quiz.status === "personal") notFound();
  await requireSpace(user, quiz.space_id);
  const folder = await getFolder(quiz.folder_id);
  const [path, { data: space }, { count }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", quiz.space_id).single(),
    db().from("quiz_attempts").select("id", { count: "exact", head: true }).eq("quiz_id", quiz.id),
  ]);
  const back = `/c/${quiz.space_id}/f/${quiz.folder_id}?tab=${quiz.kind}`;

  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: space.name, href: `/c/${quiz.space_id}` }, ...path.map((f) => ({ label: f.name, href: `/c/${quiz.space_id}/f/${f.id}` })), { label: "Edit quiz" }]} />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Edit quiz</h1>
          <p className="meta mt-1">{quiz.source === "ai" ? "Drafted by AI — read every question before publishing" : "Written by a teacher"} · {count || 0} attempts so far</p>
        </div>
        <form action={deleteQuiz}>
          <input type="hidden" name="quizId" value={quiz.id} />
          <button className="btn-danger">Delete quiz</button>
        </form>
      </div>
      <div className="mt-6"><QuizEditor quiz={quiz} backHref={back} /></div>
    </Page>
  );
}
