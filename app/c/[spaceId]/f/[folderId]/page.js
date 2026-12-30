import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, CheckCircle2, Clock, MessageSquare, PencilLine, Sparkles, Target } from "lucide-react";
import { requireSpace, requireUser } from "@/lib/auth";
import { byOrder, folderPath, formatBytes, getFolder, timeAgo } from "@/lib/data";
import { MATERIAL_TYPES, TYPE, embedFor } from "@/lib/materials";
import { chapterProgress } from "@/lib/progress";
import { db } from "@/lib/supabase/server";
import { addRequest, deleteFolder, moveFolder, renameFolder, replyToRequest, resolveRequest } from "@/app/actions";
import { createQuiz, startPractice } from "@/app/quiz-actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import FileRow from "@/components/FileRow";
import DeleteFileButton from "@/components/DeleteFileButton";
import NewFolder from "@/components/NewFolder";
import UploadPanel from "@/components/UploadPanel";
import MaterialIcon from "@/components/MaterialIcon";
import SubjectIcon from "@/components/SubjectIcon";
import Tutor from "@/components/Tutor";
import ActionButton from "@/components/ActionButton";
import { DoneButton } from "@/components/LearnButtons";
import { ProgressBar, ProgressRing } from "@/components/Progress";

export const dynamic = "force-dynamic";

export default async function FolderPage({ params, searchParams }) {
  const { spaceId, folderId } = await params;
  const { tab = "all" } = await searchParams;
  const user = await requireUser(`/c/${spaceId}/f/${folderId}`);
  await requireSpace(user, spaceId);
  const folder = await getFolder(folderId);
  if (!folder || folder.space_id !== spaceId) notFound();
  const [path, { data: space }] = await Promise.all([folderPath(folder), db().from("spaces").select("id, name").eq("id", spaceId).single()]);
  const crumbs = [{ label: space.name, href: `/c/${spaceId}` }, ...path.map((f, i) => ({ label: f.name, href: i < path.length - 1 ? `/c/${spaceId}/f/${f.id}` : undefined }))];

  if (folder.kind === "chapter") return <ChapterView {...{ user, space, folder, path, crumbs, tab }} />;
  if (folder.kind === "inbox") return <InboxView {...{ user, space, folder, crumbs }} />;
  return <SubjectView {...{ user, space, folder, path, crumbs }} />;
}

/* ============================== Subject ============================== */

function MoveButtons({ id }) {
  return (
    <span className="flex">
      {["up", "down"].map((dir) => (
        <form key={dir} action={moveFolder}>
          <input type="hidden" name="folderId" value={id} />
          <input type="hidden" name="dir" value={dir} />
          <button className="rounded-md p-1.5 text-ink-soft hover:bg-ink/5" aria-label={`Move ${dir}`}>{dir === "up" ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
        </form>
      ))}
    </span>
  );
}

function Settings({ folder, label }) {
  return (
    <details className="mt-10 text-sm">
      <summary className="cursor-pointer text-ink-soft">{label} settings</summary>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <form action={renameFolder} className="flex gap-2">
          <input type="hidden" name="folderId" value={folder.id} />
          <input name="name" defaultValue={folder.name} className="input w-64" maxLength={80} />
          <button className="btn-ghost">Rename</button>
        </form>
        <form action={deleteFolder}>
          <input type="hidden" name="folderId" value={folder.id} />
          <button className="btn-danger">Delete {label.toLowerCase()} and everything in it</button>
        </form>
      </div>
    </details>
  );
}

async function SubjectView({ user, space, folder, path, crumbs }) {
  const { data: all } = await db().from("folders").select("id, name, parent_id, kind, position").eq("space_id", space.id);
  const kids = (id) => (all || []).filter((f) => f.parent_id === id).sort(byOrder);
  const groups = [];
  const loose = [];
  kids(folder.id).forEach((c) => (c.kind === "section" ? groups.push({ section: c, chapters: kids(c.id) }) : loose.push(c)));
  if (loose.length) groups.unshift({ section: null, chapters: loose });
  const chapterIds = groups.flatMap((g) => g.chapters.map((c) => c.id));
  const [progress, { data: files }, { data: quizzes }] = await Promise.all([
    chapterProgress(user.id, chapterIds),
    chapterIds.length ? db().from("files").select("folder_id, material_type").in("folder_id", chapterIds).eq("status", "approved") : { data: [] },
    chapterIds.length ? db().from("quizzes").select("folder_id").in("folder_id", chapterIds).eq("status", "published") : { data: [] },
  ]);
  const counts = {};
  (files || []).forEach((f) => ((counts[f.folder_id] ||= {})[f.material_type] = (counts[f.folder_id][f.material_type] || 0) + 1));
  (quizzes || []).forEach((q) => ((counts[q.folder_id] ||= {}).quiz = (counts[q.folder_id].quiz || 0) + 1));
  const done = chapterIds.reduce((a, id) => a + (progress[id]?.done || 0), 0);
  const total = chapterIds.reduce((a, id) => a + (progress[id]?.total || 0), 0);
  let n = 0;

  return (
    <Page user={user}>
      <Breadcrumbs items={crumbs} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-hi/40 text-ink"><SubjectIcon name={path[0].name} size={26} /></span>
          <div>
            <h1 className="text-3xl sm:text-4xl">{folder.name}</h1>
            <p className="meta mt-1">{space.name} · {chapterIds.length} chapters · {total ? Math.round((done / total) * 100) : 0}% done</p>
          </div>
        </div>
        {user.isTeacher && (
          <div className="flex flex-wrap gap-2">
            {folder.kind === "subject" && <NewFolder spaceId={space.id} parentId={folder.id} label="Add section" kind="section" />}
            <NewFolder spaceId={space.id} parentId={folder.id} label="Add chapter" kind="chapter" />
          </div>
        )}
      </div>

      {groups.length ? (
        groups.map((g) => (
          <section key={g.section?.id || "loose"} className="mt-8">
            {g.section && (
              <div className="mb-2 flex items-center gap-2">
                <h2 className="section-title"><Link href={`/c/${space.id}/f/${g.section.id}`} className="hover:underline">{g.section.name}</Link></h2>
                {user.isTeacher && <MoveButtons id={g.section.id} />}
              </div>
            )}
            {g.chapters.length ? (
              <ol className="card ruled overflow-hidden">
                {g.chapters.map((c) => {
                  n++;
                  const p = progress[c.id] || { pct: 0 };
                  const k = counts[c.id] || {};
                  return (
                    <li key={c.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-sm ${p.pct >= 100 ? "bg-leaf text-white" : "bg-ink/5"}`}>{p.pct >= 100 ? <CheckCircle2 size={18} /> : n}</span>
                      <Link href={`/c/${space.id}/f/${c.id}`} className="group min-w-0 flex-1">
                        <span className="block truncate font-medium group-hover:underline">{c.name}</span>
                        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                          {MATERIAL_TYPES.filter((t) => k[t.key]).map((t) => <span key={t.key} style={{ color: t.color }}>{k[t.key]} {k[t.key] === 1 ? t.one.toLowerCase() : t.label.toLowerCase()}</span>)}
                          {k.quiz ? <span className="text-ballpoint">{k.quiz} quiz{k.quiz === 1 ? "" : "zes"}</span> : null}
                          {!Object.keys(k).length && <span>Nothing here yet</span>}
                        </span>
                      </Link>
                      <span className="hidden w-28 items-center gap-2 sm:flex"><ProgressBar pct={p.pct} className="flex-1" /><span className="meta w-8 text-right">{p.pct}%</span></span>
                      {user.isTeacher && <MoveButtons id={c.id} />}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="card p-4 text-sm text-ink-soft">No chapters in this section yet.{user.isTeacher && " Open it to add some."}</p>
            )}
          </section>
        ))
      ) : (
        <p className="mt-8 font-hand text-2xl text-ink-soft">No chapters yet.{user.isTeacher ? " Add the first one above." : " Your teachers are adding them soon."}</p>
      )}
      {user.isTeacher && folder.kind === "section" && (
        <div className="mt-6"><NewFolder spaceId={space.id} parentId={folder.id} label="Add chapter here" kind="chapter" /></div>
      )}
      {user.isTeacher && <Settings folder={folder} label={folder.kind === "section" ? "Section" : "Subject"} />}
    </Page>
  );
}

/* ============================== Chapter ============================== */

function MaterialItem({ f, done, teacher }) {
  const embed = f.url ? embedFor(f.url) : null;
  const meta = [
    TYPE[f.material_type]?.one,
    embed ? embed.provider : f.kind === "link" ? new URL(f.url).hostname.replace(/^www\./, "") : f.size_bytes ? formatBytes(f.size_bytes) : null,
    f.status !== "approved" ? (f.status === "pending" ? "waiting for review" : f.status) : null,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
      <MaterialIcon type={f.material_type} />
      <Link href={`/file/${f.id}`} className="group min-w-0 flex-1">
        <span className="block truncate font-medium group-hover:underline">{f.name}</span>
        <span className="meta block truncate">{meta.join(" · ")}{f.description ? ` — ${f.description}` : ""}</span>
      </Link>
      <DoneButton fileId={f.id} initial={done} compact />
      {teacher && <DeleteFileButton fileId={f.id} name={f.name} compact />}
    </li>
  );
}

function QuizItem({ q, best, teacher }) {
  const n = q.questions?.length || 0;
  return (
    <li className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
      <MaterialIcon type={q.kind} />
      <Link href={q.status === "draft" ? `/quiz/${q.id}/edit` : `/quiz/${q.id}`} className="group min-w-0 flex-1">
        <span className="block truncate font-medium group-hover:underline">{q.title}</span>
        <span className="meta block">
          {n} question{n === 1 ? "" : "s"}
          {q.time_limit_min ? ` · ${q.time_limit_min} min` : ""}
          {q.status === "draft" ? " · draft (only teachers see this)" : ""}
          {q.status === "personal" ? ` · your AI set · ${timeAgo(q.created_at)}` : ""}
        </span>
      </Link>
      {best !== undefined && <span className={`font-mono text-sm font-semibold ${best >= 0.7 ? "text-leaf" : "text-pen"}`}>{Math.round(best * 100)}%</span>}
      {teacher && q.status !== "personal" && <Link href={`/quiz/${q.id}/edit`} className="rounded-md p-2 text-ink-soft hover:bg-ink/5" aria-label="Edit quiz"><PencilLine size={16} /></Link>}
    </li>
  );
}

async function ChapterView({ user, space, folder, path, crumbs, tab }) {
  const teacher = user.isTeacher;
  const subject = path[0];
  const [{ data: rawFiles }, { data: quizzes }, { data: doneRows }, { data: requests }, { data: tree }] = await Promise.all([
    db().from("files").select("*").eq("folder_id", folder.id).neq("status", "uploading").order("position", { nullsFirst: false }).order("created_at"),
    db().from("quizzes").select("id, title, kind, status, time_limit_min, questions, created_by, created_at").eq("folder_id", folder.id).order("created_at"),
    db().from("completions").select("file_id").eq("user_id", user.id),
    db().from("requests").select("*, profiles!user_id(name), request_replies(*, profiles!user_id(name))").eq("folder_id", folder.id).order("resolved").order("created_at", { ascending: false }).limit(20),
    db().from("folders").select("id, name, parent_id, kind, position").eq("space_id", space.id),
  ]);
  const files = (rawFiles || []).filter((f) => f.status === "approved" || teacher);
  const visibleQuizzes = (quizzes || []).filter((q) => q.status === "published" || (q.status === "draft" && teacher) || (q.status === "personal" && q.created_by === user.id));
  const quizIds = visibleQuizzes.map((q) => q.id);
  const { data: attempts } = quizIds.length ? await db().from("quiz_attempts").select("quiz_id, score, total").eq("user_id", user.id).in("quiz_id", quizIds) : { data: [] };
  const best = {};
  (attempts || []).forEach((a) => (best[a.quiz_id] = Math.max(best[a.quiz_id] ?? 0, a.total ? a.score / a.total : 0)));
  const doneSet = new Set((doneRows || []).map((d) => d.file_id));
  const progress = (await chapterProgress(user.id, [folder.id]))[folder.id];

  // previous / next chapter within the subject
  const kids = (id) => (tree || []).filter((f) => f.parent_id === id).sort(byOrder);
  const order = [];
  const walk = (id) => kids(id).forEach((c) => (c.kind === "chapter" ? order.push(c) : walk(c.id)));
  walk(subject.id);
  const at = order.findIndex((c) => c.id === folder.id);
  const prev = order[at - 1], next = order[at + 1];

  const byType = Object.fromEntries(MATERIAL_TYPES.map((t) => [t.key, files.filter((f) => f.material_type === t.key)]));
  const practiceQuizzes = visibleQuizzes.filter((q) => q.kind === "practice" && q.status !== "personal");
  const myPractice = visibleQuizzes.filter((q) => q.status === "personal").reverse().slice(0, 3);
  const tests = visibleQuizzes.filter((q) => q.kind === "test");
  const tabCount = (k) => byType[k].length + (k === "practice" ? practiceQuizzes.length : k === "test" ? tests.length : 0);
  const tabs = [{ key: "all", label: "All", count: files.length + practiceQuizzes.length + tests.length }, ...MATERIAL_TYPES.map((t) => ({ key: t.key, label: t.label, count: tabCount(t.key) }))].filter((t) => t.key === "all" || t.count > 0 || t.key === "practice" || teacher);
  const active = tabs.some((t) => t.key === tab) ? tab : "all";
  const shown = active === "all" ? MATERIAL_TYPES : MATERIAL_TYPES.filter((t) => t.key === active);
  const number = at >= 0 ? at + 1 : null;

  return (
    <Page user={user} wide>
      <Breadcrumbs items={crumbs} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <ProgressRing pct={progress.pct} size={60} />
          <div className="min-w-0">
            <p className="label">{subject.name}{number ? ` · Chapter ${number} of ${order.length}` : ""}</p>
            <h1 className="mt-1 text-3xl leading-tight sm:text-4xl">{folder.name}</h1>
            <p className="meta mt-1">{progress.done}/{progress.total} done{progress.best !== null ? ` · best quiz ${Math.round(progress.best * 100)}%` : ""}</p>
          </div>
        </div>
        <ActionButton action={startPractice} fields={{ folderId: folder.id }} className="btn-primary" busyText="Writing your questions…" note="Takes about 15 seconds">
          <Target size={16} /> Quick AI practice
        </ActionButton>
      </div>

      <nav className="-mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-line px-4" aria-label="Material types">
        {tabs.map((t) => (
          <Link key={t.key} href={`?tab=${t.key}`} scroll={false} className={`shrink-0 border-b-2 px-3 py-2.5 text-sm ${active === t.key ? "border-ink font-semibold text-ink" : "border-transparent text-ink-soft hover:text-ink"}`} aria-current={active === t.key ? "page" : undefined}>
            {t.label} <span className="meta">{t.count}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-8">
          {teacher && (
            <details className="card p-4" open={!files.length}>
              <summary className="cursor-pointer font-medium">Teacher tools — add materials and quizzes</summary>
              <div className="mt-4 space-y-4">
                <UploadPanel folderId={folder.id} defaultType={["all", "practice", "test"].includes(active) ? "auto" : active} />
                <div className="flex flex-wrap items-start gap-2">
                  <ActionButton action={createQuiz} fields={{ folderId: folder.id, mode: "ai", kind: active === "test" ? "test" : "practice", count: "10" }} className="btn-ghost" busyText="AI is drafting 10 questions…" note="About 20 seconds. You'll edit before publishing.">
                    <Sparkles size={16} className="text-ballpoint" /> Draft a {active === "test" ? "test" : "quiz"} with AI
                  </ActionButton>
                  <ActionButton action={createQuiz} fields={{ folderId: folder.id, mode: "blank", kind: active === "test" ? "test" : "practice" }} className="btn-ghost" busyText="Creating…">
                    <PencilLine size={16} /> Write a {active === "test" ? "test" : "quiz"} yourself
                  </ActionButton>
                </div>
              </div>
            </details>
          )}

          {shown.map((t) => {
            const list = byType[t.key];
            const qz = t.key === "practice" ? practiceQuizzes : t.key === "test" ? tests : [];
            if (active === "all" && !list.length && !qz.length) return null;
            return (
              <section key={t.key}>
                <h2 className="section-title mb-2 flex items-center gap-2" style={{ color: t.color }}>{t.label}</h2>
                {t.key === "video" && list.some((f) => f.url && embedFor(f.url)) && active === "video" && (
                  <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    {list.filter((f) => f.url && embedFor(f.url)).slice(0, 4).map((f) => (
                      <Link key={f.id} href={`/file/${f.id}`} className="card overflow-hidden hover:border-ink/40">
                        <div className="relative aspect-video bg-ink/90">
                          <iframe src={embedFor(f.url).src} title={f.name} className="pointer-events-none absolute inset-0 h-full w-full" loading="lazy" tabIndex={-1} />
                        </div>
                        <p className="truncate px-3 py-2 text-sm font-medium">{f.name}</p>
                      </Link>
                    ))}
                  </div>
                )}
                {list.length + qz.length > 0 ? (
                  <ul className="card ruled overflow-hidden">
                    {qz.map((q) => <QuizItem key={q.id} q={q} best={best[q.id]} teacher={teacher} />)}
                    {list.map((f) => <MaterialItem key={f.id} f={f} done={doneSet.has(f.id)} teacher={teacher} />)}
                  </ul>
                ) : (
                  <p className="card p-4 text-sm text-ink-soft">{t.key === "practice" ? "No practice sets from your teacher yet — try Quick AI practice above." : `No ${t.label.toLowerCase()} yet.`}</p>
                )}
                {t.key === "practice" && myPractice.length > 0 && (
                  <>
                    <p className="label mb-2 mt-4">Your recent AI practice</p>
                    <ul className="card ruled overflow-hidden">{myPractice.map((q) => <QuizItem key={q.id} q={q} best={best[q.id]} />)}</ul>
                  </>
                )}
              </section>
            );
          })}
          {active === "all" && !files.length && !practiceQuizzes.length && !tests.length && (
            <p className="font-hand text-2xl text-ink-soft">{teacher ? "Add the first lesson with the teacher tools above." : "Lessons for this chapter are on the way. Meanwhile, try Quick AI practice or ask the tutor."}</p>
          )}

          <nav className="flex flex-wrap justify-between gap-3 border-t border-line pt-5" aria-label="Chapters">
            {prev ? <Link href={`/c/${space.id}/f/${prev.id}`} className="btn-ghost max-w-full"><ArrowLeft size={16} /> <span className="truncate">{prev.name}</span></Link> : <span />}
            {next && <Link href={`/c/${space.id}/f/${next.id}`} className="btn-primary max-w-full"><span className="truncate">{next.name}</span> <ArrowRight size={16} /></Link>}
          </nav>

          <section>
            <h2 className="section-title mb-3">Ask your teacher <span className="font-hand text-xl text-pen">— missing something?</span></h2>
            <form action={addRequest} className="card flex gap-2 p-3">
              <input type="hidden" name="folderId" value={folder.id} />
              <input name="body" className="input" placeholder="Could we get a summary of this chapter?" maxLength={500} required />
              <button className="btn-primary shrink-0">Ask</button>
            </form>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2">
              {(requests || []).map((r, i) => (
                <li key={r.id} className={`sticky-note ${r.resolved ? "opacity-60" : ""}`} style={{ transform: `rotate(${[-1.2, 0.8, -0.4, 1.1][i % 4]}deg)` }}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-hand text-[1.375rem] leading-6">{r.body}</p>
                    {(r.user_id === user.id || teacher) && (
                      <form action={resolveRequest}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <button className="text-ink-soft hover:text-emerald-600" aria-label={r.resolved ? "Mark as open" : "Mark as solved"}><CheckCircle2 size={18} className={r.resolved ? "text-emerald-600" : ""} /></button>
                      </form>
                    )}
                  </div>
                  <p className="meta mt-1">— {r.profiles?.name?.split(" ")[0] || "Someone"} · {timeAgo(r.created_at)}{r.resolved ? " · solved" : ""}</p>
                  {r.request_replies?.length > 0 && (
                    <ul className="mt-3 space-y-2 border-l-2 border-ink/20 pl-3">
                      {r.request_replies.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((rep) => (
                        <li key={rep.id} className="text-sm"><span className="font-medium">{rep.profiles?.name?.split(" ")[0] || "Someone"}: </span>{rep.body}</li>
                      ))}
                    </ul>
                  )}
                  {!r.resolved && (
                    <form action={replyToRequest} className="mt-3 flex gap-2">
                      <input type="hidden" name="requestId" value={r.id} />
                      <input name="body" className="input min-h-[36px] bg-card/70" placeholder="Reply…" maxLength={500} required />
                      <button className="btn-ghost shrink-0 px-3" aria-label="Send reply"><MessageSquare size={16} /></button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
          {teacher && <Settings folder={folder} label="Chapter" />}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24"><Tutor folderId={folder.id} chapterName={folder.name} /></div>
        </aside>
      </div>
      <div className="lg:hidden"><Tutor folderId={folder.id} chapterName={folder.name} floating /></div>
    </Page>
  );
}

/* ============================== Unsorted ============================== */

async function InboxView({ user, space, folder, crumbs }) {
  if (!user.isTeacher) notFound();
  const { data: files } = await db().from("files").select("*, profiles!uploader_id(name)").eq("folder_id", folder.id).neq("status", "uploading").order("created_at", { ascending: false });
  return (
    <Page user={user}>
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-3 text-3xl">Unsorted</h1>
      <p className="mt-1 text-ink-soft">Files from <Link href={`/c/${space.id}/sort`} className="underline">Sort my files</Link> that still need a chapter. Open one and use “Move to chapter”.</p>
      <div className="mt-6">
        {files?.length ? (
          <div className="card ruled overflow-hidden">
            {files.map((f) => (
              <div key={f.id} className="flex items-center">
                <div className="min-w-0 flex-1"><FileRow file={f} /></div>
                <DeleteFileButton fileId={f.id} name={f.name} compact />
              </div>
            ))}
          </div>
        ) : (
          <p className="card flex items-center gap-2 p-5 text-ink-soft"><Clock size={16} /> Nothing waiting. Nice.</p>
        )}
      </div>
    </Page>
  );
}
