import { notFound } from "next/navigation";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import { canModerate, requireSpace, requireUser } from "@/lib/auth";
import { folderPath, formatBytes, getFolder, timeAgo } from "@/lib/data";
import { downloadUrl, imageUrl, previewUrl } from "@/lib/drive";
import { db } from "@/lib/supabase/server";
import { addComment, deleteComment, deleteFile } from "@/app/actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import StatusChip from "@/components/StatusChip";
import VoteButton from "@/components/VoteButton";

export const dynamic = "force-dynamic";

export default async function FilePage({ params }) {
  const { fileId } = await params;
  const user = await requireUser(`/file/${fileId}`);
  const { data: file } = await db().from("files").select("*, profiles!uploader_id(name)").eq("id", fileId).maybeSingle();
  if (!file) notFound();
  const role = await requireSpace(user, file.space_id);
  const moderator = canModerate(role);
  if (file.status !== "approved" && !moderator && file.uploader_id !== user.id) notFound();

  const folder = await getFolder(file.folder_id);
  const [path, { data: space }, { data: comments }, { data: myVote }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", file.space_id).single(),
    db().from("comments").select("*, profiles!user_id(name, avatar_url)").eq("file_id", fileId).order("created_at"),
    db().from("votes").select("file_id").eq("file_id", fileId).eq("user_id", user.id).maybeSingle(),
    db().from("file_views").upsert({ user_id: user.id, file_id: fileId, viewed_at: new Date().toISOString() }),
  ]);

  const crumbs = [
    { label: space.name, href: `/c/${file.space_id}` },
    ...path.map((f) => ({ label: f.name, href: `/c/${file.space_id}/f/${f.id}` })),
    { label: file.name },
  ];

  return (
    <Page user={user} wide>
      <Breadcrumbs items={crumbs} />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
            {file.name} <StatusChip status={file.status} />
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Added by {file.profiles?.name || "someone"} · {timeAgo(file.created_at)}
            {file.size_bytes ? ` · ${formatBytes(file.size_bytes)}` : ""}
          </p>
          {file.description && <p className="mt-2 max-w-2xl text-sm">{file.description}</p>}
          {file.status !== "approved" && file.ai_verdict?.reason && (
            <p className="mt-2 max-w-2xl rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">AI check: {file.ai_verdict.reason}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <VoteButton fileId={file.id} voted={Boolean(myVote)} count={file.votes} />
          {file.drive_file_id && (
            <a href={downloadUrl(file.drive_file_id)} className="btn-ghost" target="_blank" rel="noreferrer"><Download size={16} /> Download</a>
          )}
          {file.url && (
            <a href={file.url} className="btn-primary" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open link</a>
          )}
          {(moderator || file.uploader_id === user.id) && (
            <form action={deleteFile}>
              <input type="hidden" name="fileId" value={file.id} />
              <button className="btn-danger" aria-label="Delete file"><Trash2 size={16} /></button>
            </form>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="card overflow-hidden">
          {file.kind === "image" && file.drive_file_id && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl(file.drive_file_id)} alt={file.name} className="mx-auto max-h-[80vh] w-auto" referrerPolicy="no-referrer" />
          )}
          {file.kind !== "image" && file.drive_file_id && (
            <iframe src={previewUrl(file.drive_file_id)} title={file.name} className="h-[78vh] w-full bg-ink/5" allow="autoplay" />
          )}
          {file.kind === "link" && (
            <div className="p-8 text-center">
              <p className="text-sm text-ink-soft">This is a link to an outside resource.</p>
              <a href={file.url} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-ballpoint underline">{file.url}</a>
            </div>
          )}
        </div>

        <aside>
          <h2 className="mb-2 text-sm font-semibold text-ink-soft">Comments · {comments?.length || 0}</h2>
          <form action={addComment} className="card p-3">
            <input type="hidden" name="fileId" value={file.id} />
            <textarea name="body" rows={2} maxLength={1000} required className="input min-h-[64px] py-2" placeholder="Helpful? Missing a page? Say it here." />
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
                {(c.user_id === user.id || moderator) && (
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
