import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Download, ExternalLink } from "lucide-react";
import { requireSpace, requireUser } from "@/lib/auth";
import { byOrder, folderPath, formatBytes, getFolder, timeAgo } from "@/lib/data";
import { downloadUrl, imageUrl, previewUrl } from "@/lib/drive";
import { folderChoices } from "@/lib/folders";
import { MATERIAL_TYPES, TYPE, embedFor } from "@/lib/materials";
import { markStudyDay } from "@/lib/progress";
import { db } from "@/lib/supabase/server";
import { addComment, deleteComment, setMaterialType } from "@/app/actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import MaterialIcon from "@/components/MaterialIcon";
import DeleteFileButton from "@/components/DeleteFileButton";
import MoveToChapter from "@/components/MoveToChapter";
import { BookmarkButton, DoneButton } from "@/components/LearnButtons";
import StatusChip from "@/components/StatusChip";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }) {
  const { fileId } = await params;
  const user = await requireUser(`/file/${fileId}`);
  const { data: file } = await db().from("files").select("*, profiles!uploader_id(name)").eq("id", fileId).maybeSingle();
  if (!file) notFound();
  await requireSpace(user, file.space_id);
  if (file.status !== "approved" && !user.isTeacher && file.uploader_id !== user.id) notFound();

  const folder = await getFolder(file.folder_id);
  const [path, { data: space }, { data: comments }, { data: done }, { data: mark }, { data: siblings }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", file.space_id).single(),
    db().from("comments").select("*, profiles!user_id(name)").eq("file_id", fileId).order("created_at"),
    db().from("completions").select("file_id").eq("user_id", user.id).eq("file_id", fileId).maybeSingle(),
    db().from("bookmarks").select("file_id").eq("user_id", user.id).eq("file_id", fileId).maybeSingle(),
    db().from("files").select("id, name, material_type, position, created_at").eq("folder_id", file.folder_id).eq("status", "approved"),
    db().from("file_views").upsert({ user_id: user.id, file_id: fileId, viewed_at: new Date().toISOString() }),
    markStudyDay(user.id),
  ]);
  const choices = user.isTeacher ? await folderChoices(file.space_id) : [];

  // previous / next material in the chapter, grouped by type order
  const typeOrder = Object.fromEntries(MATERIAL_TYPES.map((t, i) => [t.key, i]));
  const list = (siblings || []).sort((a, b) => typeOrder[a.material_type] - typeOrder[b.material_type] || (a.position ?? 1e9) - (b.position ?? 1e9) || new Date(a.created_at) - new Date(b.created_at));
  const at = list.findIndex((f) => f.id === file.id);
  const prev = list[at - 1], next = list[at + 1];

  const embed = file.url ? embedFor(file.url) : null;
  const crumbs = [{ label: space.name, href: `/c/${file.space_id}` }, ...path.map((f) => ({ label: f.name, href: `/c/${file.space_id}/f/${f.id}` })), { label: file.name }];

  return (
    <Page user={user} wide>
      <Breadcrumbs items={crumbs} />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <MaterialIcon type={file.material_type} size={46} />
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 font-sans text-xl font-semibold tracking-tight sm:text-2xl">{file.name} {file.status !== "approved" && <StatusChip status={file.status} />}</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              {TYPE[file.material_type]?.one} · added by {file.profiles?.name || "a teacher"} · {timeAgo(file.created_at)}
              {file.size_bytes ? ` · ${formatBytes(file.size_bytes)}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <DoneButton fileId={file.id} initial={Boolean(done)} />
          <BookmarkButton fileId={file.id} initial={Boolean(mark)} />
          {file.drive_file_id && <a href={downloadUrl(file.drive_file_id)} className="btn-ghost" target="_blank" rel="noreferrer"><Download size={16} /> Download</a>}
          {file.url && <a href={file.url} className="btn-ghost" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open</a>}
        </div>
      </div>
      {file.description && <p className="mt-3 max-w-3xl">{file.description}</p>}

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="card overflow-hidden">
            {embed && (
              <div className={`relative w-full bg-black ${embed.three ? "aspect-[4/3]" : "aspect-video"}`}>
                <iframe src={embed.src} title={file.name} className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen; picture-in-picture; xr-spatial-tracking; accelerometer; gyroscope" allowFullScreen />
              </div>
            )}
            {file.kind === "image" && file.drive_file_id && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(file.drive_file_id)} alt={file.name} className="mx-auto max-h-[80vh] w-auto" referrerPolicy="no-referrer" />
            )}
            {file.kind !== "image" && file.drive_file_id && (
              <iframe src={previewUrl(file.drive_file_id)} title={file.name} className={`w-full bg-ink/5 ${file.kind === "video" ? "aspect-video" : "h-[78vh]"}`} allow="autoplay; fullscreen" allowFullScreen />
            )}
            {file.url && !embed && (
              <div className="p-10 text-center">
                <p className="text-sm text-ink-soft">This lesson lives on another website.</p>
                <a href={file.url} target="_blank" rel="noreferrer" className="btn-primary mt-4"><ExternalLink size={16} /> Open {new URL(file.url).hostname.replace(/^www\./, "")}</a>
              </div>
            )}
          </div>

          <nav className="mt-5 flex flex-wrap justify-between gap-3" aria-label="Lessons in this chapter">
            {prev ? <Link href={`/file/${prev.id}`} className="btn-ghost max-w-full"><ArrowLeft size={16} /> <span className="truncate">{prev.name}</span></Link> : <Link href={`/c/${file.space_id}/f/${file.folder_id}`} className="btn-ghost"><ArrowLeft size={16} /> Chapter</Link>}
            {next ? <Link href={`/file/${next.id}`} className="btn-primary max-w-full"><span className="truncate">Next: {next.name}</span> <ArrowRight size={16} /></Link> : <Link href={`/c/${file.space_id}/f/${file.folder_id}?tab=practice`} className="btn-primary">Practise this chapter <ArrowRight size={16} /></Link>}
          </nav>

          {user.isTeacher && (
            <details className="card mt-6 p-4 text-sm">
              <summary className="cursor-pointer font-medium">Teacher settings</summary>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <form action={setMaterialType} className="flex items-center gap-2">
                  <input type="hidden" name="fileId" value={file.id} />
                  <select name="type" defaultValue={file.material_type} className="input w-auto text-sm" aria-label="Material type">
                    {MATERIAL_TYPES.map((t) => <option key={t.key} value={t.key}>{t.one}</option>)}
                  </select>
                  <button className="btn-ghost">Change type</button>
                </form>
                <MoveToChapter fileId={file.id} folders={choices} current={file.folder_id} />
                <DeleteFileButton fileId={file.id} name={file.name} />
              </div>
            </details>
          )}
        </div>

        <aside>
          <h2 className="mb-2 text-sm font-semibold text-ink-soft">Questions & comments · {comments?.length || 0}</h2>
          <form action={addComment} className="card p-3">
            <input type="hidden" name="fileId" value={file.id} />
            <textarea name="body" rows={2} maxLength={1000} required className="input min-h-[64px] py-2" placeholder="A question about this lesson, or a thank-you to your teacher" />
            <button className="btn-primary mt-2 w-full">Post</button>
          </form>
          <ul className="mt-3 space-y-3">
            {(comments || []).map((c) => (
              <li key={c.id} className="card p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{c.profiles?.name || "Someone"}</span>
                  <span className="text-xs text-ink-soft">{timeAgo(c.created_at)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
                {(c.user_id === user.id || user.isTeacher) && (
                  <form action={deleteComment} className="mt-1 text-right">
                    <input type="hidden" name="commentId" value={c.id} />
                    <button className="text-xs text-ink-soft hover:text-red-600">Delete</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Page>
  );
}
