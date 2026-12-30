import Link from "next/link";
import { Bookmark, CircleCheck, Flame, FolderHeart, GraduationCap, Library, PlayCircle, Sparkles, Target, Trophy } from "lucide-react";
import { setMyGrade } from "@/app/actions";
import { getUser, requireUser } from "@/lib/auth";
import Landing from "@/components/Landing";
import { STAGES, className, timeAgo } from "@/lib/data";
import { chapterProgress, chaptersUnder, rollUp, streak } from "@/lib/progress";
import { TYPE } from "@/lib/materials";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import FolderCard from "@/components/FolderCard";
import MaterialIcon from "@/components/MaterialIcon";

export const dynamic = "force-dynamic";

function Section({ icon: Icon, title, action, children }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="section-title flex items-center gap-2"><Icon size={16} className="text-pen" /> {title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ icon: Icon, value, label, tone = "text-ink" }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <Icon size={22} className={tone} />
      <div>
        <p className="font-display text-2xl leading-none">{value}</p>
        <p className="meta mt-1">{label}</p>
      </div>
    </div>
  );
}

function ClassPicker({ classes, current }) {
  return (
    <form action={setMyGrade} className="space-y-5">
      {STAGES.map(([stage, grades]) => (
        <div key={stage}>
          <p className="label mb-2">{stage}</p>
          <div className="flex flex-wrap gap-2">
            {grades.filter((g) => classes.some((c) => c.grade === g)).map((g) => (
              <button key={g} name="grade" value={g} className={g === current ? "btn-primary" : "btn-ghost min-w-[92px]"}>{className(g)}</button>
            ))}
          </div>
        </div>
      ))}
    </form>
  );
}

export default async function Dashboard({ searchParams }) {
  const { grade: gradeParam } = await searchParams;
  const visitor = await getUser();
  if (!visitor) return <Landing />;
  const user = await requireUser("/");
  const firstName = (user.name || "").split(" ")[0] || "there";
  const { data: classes } = await db().from("spaces").select("id, name, grade").not("grade", "is", null).order("grade");
  const mine = (classes || []).find((c) => c.grade === user.grade);

  if (!mine || gradeParam === "change") {
    return (
      <Page user={user}>
        <h1 className="text-3xl sm:text-4xl">Hey <span className="marker">{firstName}</span></h1>
        <p className="mt-2 max-w-xl text-ink-soft">Which class are you in? Your dashboard will show its subjects, your progress and what to study next. You can still open every other class.</p>
        <div className="card mt-8 p-5"><ClassPicker classes={classes || []} current={user.grade} /></div>
        {mine && <Link href="/" className="mt-4 inline-block text-sm text-ink-soft underline">Cancel</Link>}
        {!user.isTeacher && (
          <p className="mt-8 text-sm text-ink-soft">Are you a teacher? <Link href="/teach" className="text-ballpoint underline">Ask for teacher access</Link> to add lessons and quizzes.</p>
        )}
      </Page>
    );
  }

  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: subjects }, st, { data: viewed }, { data: marks }, { data: attempts }, { count: doneCount }, { data: board }] = await Promise.all([
    db().from("folders").select("id, name, position, kind").eq("space_id", mine.id).eq("kind", "subject"),
    streak(user.id),
    db().from("file_views").select("viewed_at, files(id, name, material_type, status, folder_id, space_id, folders(name))").eq("user_id", user.id).order("viewed_at", { ascending: false }).limit(4),
    db().from("bookmarks").select("created_at, files(id, name, material_type, status, folders(name))").eq("user_id", user.id).order("created_at", { ascending: false }).limit(6),
    db().from("quiz_attempts").select("id, score, total, finished_at, quizzes(id, title, kind)").eq("user_id", user.id).order("finished_at", { ascending: false }).limit(20),
    db().from("completions").select("file_id", { count: "exact", head: true }).eq("user_id", user.id),
    db().rpc("class_leaderboard", { p_space: mine.id, p_since: monthAgo }),
  ]);
  const subjectList = (subjects || []).sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.name.localeCompare(b.name));
  const chapters = await chaptersUnder(mine.id, subjectList.map((s) => s.id));
  const allChapters = Object.values(chapters).flat();
  const progress = await chapterProgress(user.id, allChapters.map((c) => c.id));
  const avg = attempts?.length ? Math.round((attempts.reduce((a, t) => a + (t.total ? t.score / t.total : 0), 0) / attempts.length) * 100) : null;
  const top = (board || []).slice(0, 5);
  const rank = (board || []).findIndex((b) => b.user_id === user.id);
  const { data: names } = top.length ? await db().from("profiles").select("id, name").in("id", top.map((t) => t.user_id)) : { data: [] };
  const nameOf = Object.fromEntries((names || []).map((n) => [n.id, (n.name || "Student").split(" ")[0]]));
  const continueList = (viewed || []).map((v) => v.files).filter((f) => f && f.status === "approved");

  return (
    <Page user={user}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl">Hey <span className="marker">{firstName}</span></h1>
          <p className="mt-2 text-ink-soft">
            {mine.name} · <Link href="/?grade=change" className="underline">change class</Link>
            {st.studiedToday ? " · you've studied today" : " · a little study today keeps your streak going"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/my" className="btn-ghost"><FolderHeart size={16} /> My files</Link>
          <Link href={`/c/${mine.id}`} className="btn-primary"><Library size={16} /> Open {mine.name}</Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Flame} value={`${st.current} day${st.current === 1 ? "" : "s"}`} label="study streak" tone="text-pen" />
        <Stat icon={CircleCheck} value={doneCount || 0} label="lessons finished" tone="text-leaf" />
        <Stat icon={Target} value={avg === null ? "—" : `${avg}%`} label="average quiz score" tone="text-ballpoint" />
        <Stat icon={Trophy} value={rank >= 0 ? `#${rank + 1}` : "—"} label={`in ${mine.name} this month`} tone="text-[#b7791f]" />
      </div>

      {continueList.length > 0 && (
        <Section icon={PlayCircle} title="Continue learning">
          <div className="grid gap-3 sm:grid-cols-2">
            {continueList.map((f) => (
              <Link key={f.id} href={`/file/${f.id}`} className="card flex items-center gap-3 p-3 hover:border-ink/40">
                <MaterialIcon type={f.material_type} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{f.name}</span>
                  <span className="meta block truncate">{TYPE[f.material_type]?.one} · {f.folders?.name}</span>
                </span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      <Section icon={GraduationCap} title={`Your subjects · ${mine.name}`} action={<Link href="/classes" className="text-sm text-ink-soft underline">All classes</Link>}>
        {subjectList.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjectList.map((s) => {
              const p = rollUp(chapters[s.id] || [], progress);
              return <FolderCard key={s.id} href={`/c/${mine.id}/f/${s.id}`} name={s.name} icon meta={`${(chapters[s.id] || []).length} chapters`} progress={p.pct} />;
            })}
          </div>
        ) : (
          <p className="card p-5 text-ink-soft">No subjects in {mine.name} yet — your teachers are setting it up.{user.isTeacher && <> <Link href={`/c/${mine.id}/syllabus`} className="text-ballpoint underline">Add them from the syllabus</Link>.</>}</p>
        )}
      </Section>

      <div className="grid gap-x-8 lg:grid-cols-2">
        <Section icon={Trophy} title="Leaderboard" action={<Link href={`/c/${mine.id}/leaderboard`} className="text-sm text-ink-soft underline">See all</Link>}>
          {top.length ? (
            <ol className="card ruled overflow-hidden">
              {top.map((t, k) => (
                <li key={t.user_id} className={`flex items-center gap-3 px-4 py-2.5 ${t.user_id === user.id ? "bg-hi/20" : ""}`}>
                  <span className="w-6 font-display text-lg">{k + 1}</span>
                  <span className="flex-1 truncate">{t.user_id === user.id ? "You" : nameOf[t.user_id] || "Student"}</span>
                  <span className="meta">{t.points} pts</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="font-hand text-xl text-ink-soft">Finish a lesson or a quiz to get on the board.</p>
          )}
        </Section>

        <Section icon={Target} title="Recent quiz results">
          {attempts?.length ? (
            <ul className="card ruled overflow-hidden">
              {attempts.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link href={`/quiz/${a.quizzes?.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hi/10">
                    <span className="min-w-0 flex-1 truncate">{a.quizzes?.title || "Quiz"}</span>
                    <span className="meta">{timeAgo(a.finished_at)}</span>
                    <span className={`font-mono text-sm font-semibold ${a.total && a.score / a.total >= 0.7 ? "text-leaf" : "text-pen"}`}>{a.score}/{a.total}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-hand text-xl text-ink-soft">No quizzes yet. Every chapter has a quick AI practice set.</p>
          )}
        </Section>
      </div>

      {marks?.length > 0 && (
        <Section icon={Bookmark} title="Saved for later">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {marks.map((m) => m.files).filter((f) => f && f.status === "approved").map((f) => (
              <Link key={f.id} href={`/file/${f.id}`} className="card flex items-center gap-3 p-3 hover:border-ink/40">
                <MaterialIcon type={f.material_type} size={34} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{f.name}</span><span className="meta block truncate">{f.folders?.name}</span></span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {!user.isTeacher && (
        <p className="mt-12 flex items-center gap-2 text-sm text-ink-soft"><Sparkles size={14} /> Are you a teacher? <Link href="/teach" className="text-ballpoint underline">Ask for teacher access</Link></p>
      )}
    </Page>
  );
}
