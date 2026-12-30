import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/data";
import { cleanSettings, decodeSettings, COOKIE } from "@/lib/settings";
import { db } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import Page from "@/components/Page";
import LookForm from "@/components/LookForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your profile · StudyKaro" };

export default async function Profile() {
  const user = await requireUser("/profile");
  const mine = (table, select, column, order) => db().from(table).select(select, { count: "exact" }).eq(column, user.id).order(order, { ascending: false }).limit(10);
  const [uploads, finished, quizzes, comments, books, days] = await Promise.all([
    mine("files", "name, created_at", "uploader_id", "created_at"),
    mine("completions", "completed_at, files(name)", "user_id", "completed_at"),
    mine("quiz_attempts", "finished_at, score, total, quizzes(title)", "user_id", "finished_at"),
    mine("comments", "body, created_at", "user_id", "created_at"),
    mine("textbooks", "title, created_at", "user_id", "created_at"),
    db().from("study_days").select("day", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  const history = [
    ...(uploads.data || []).map((r) => [r.created_at, `Uploaded ${r.name}`]),
    ...(finished.data || []).map((r) => [r.completed_at, `Finished ${r.files?.name || "a lesson"}`]),
    ...(quizzes.data || []).map((r) => [r.finished_at, `Scored ${r.score}/${r.total} on ${r.quizzes?.title || "a quiz"}`]),
    ...(comments.data || []).map((r) => [r.created_at, `Commented: ${r.body.slice(0, 80)}`]),
    ...(books.data || []).map((r) => [r.created_at, `Added textbook ${r.title}`]),
  ].sort((a, b) => new Date(b[0]) - new Date(a[0])).slice(0, 25);
  const role = user.isAdmin ? "Admin" : user.role === "teacher" ? "Teacher" : "Student";
  const look = decodeSettings((await cookies()).get(COOKIE)?.value) || cleanSettings(user.settings);
  const stats = [["Days studied", days.count], ["Lessons finished", finished.count], ["Quizzes taken", quizzes.count], ["Uploads", uploads.count]];

  return (
    <Page user={user}>
      <h1 className="text-3xl">{user.name}</h1>
      <p className="mt-1 text-ink-soft">{user.email} · {role} · joined {new Date(user.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, n]) => (
          <div key={label} className="card p-4">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="font-display text-2xl">{n || 0}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl">What you have done</h2>
          {history.length ? (
            <ul className="card ruled">
              {history.map(([at, text], i) => (
                <li key={i} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                  <span className="min-w-0 break-words">{text}</span>
                  <span className="shrink-0 text-ink-soft">{timeAgo(at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card p-5 text-ink-soft">Nothing yet. Open a chapter to get started.</p>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-xl">How StudyKaro looks</h2>
          <LookForm initial={look} />
        </section>
      </div>
    </Page>
  );
}
