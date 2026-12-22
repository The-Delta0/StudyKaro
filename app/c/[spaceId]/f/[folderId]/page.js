import { notFound } from "next/navigation";
import { CheckCircle2, MessageSquare } from "lucide-react";
import { canModerate, requireSpace, requireUser } from "@/lib/auth";
import { folderPath, getFolder, timeAgo } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { addRequest, deleteFolder, renameFolder, replyToRequest, resolveRequest } from "@/app/actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import FolderCard from "@/components/FolderCard";
import FileRow from "@/components/FileRow";
import DeleteFileButton from "@/components/DeleteFileButton";
import NewFolder from "@/components/NewFolder";
import FavouriteButton from "@/components/FavouriteButton";
import UploadPanel from "@/components/UploadPanel";

export const dynamic = "force-dynamic";

const SORTS = { top: "Most upvoted", new: "Newest" };

export default async function FolderPage({ params, searchParams }) {
  const { spaceId, folderId } = await params;
  const { sort = "top" } = await searchParams;
  const user = await requireUser(`/c/${spaceId}/f/${folderId}`);
  const role = await requireSpace(user, spaceId);
  const folder = await getFolder(folderId);
  if (!folder || folder.space_id !== spaceId) notFound();
  const moderator = canModerate(role);

  const [path, { data: space }, { data: children }, filesQuery, { data: fav }, { data: requests }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", spaceId).single(),
    db().from("folders").select("id, name").eq("parent_id", folderId).order("name"),
    (() => {
      let q = db().from("files").select("*, profiles!uploader_id(name)").eq("folder_id", folderId).neq("status", "uploading");
      q = sort === "new" ? q.order("created_at", { ascending: false }) : q.order("votes", { ascending: false }).order("created_at", { ascending: false });
      return q;
    })(),
    db().from("favourites").select("folder_id").eq("user_id", user.id).eq("folder_id", folderId).maybeSingle(),
    db().from("requests").select("*, profiles!user_id(name), request_replies(*, profiles!user_id(name))").eq("folder_id", folderId).order("resolved").order("created_at", { ascending: false }).limit(20),
  ]);
  const files = (filesQuery.data || []).filter((f) => f.status === "approved" || moderator || f.uploader_id === user.id);
  const best = sort === "top" && files[0]?.status === "approved" && files[0].votes >= 2 ? files[0].id : null;

  const crumbs = [{ label: "Home", href: "/" }, { label: space.name, href: `/c/${spaceId}` }, ...path.map((f) => ({ label: f.name, href: `/c/${spaceId}/f/${f.id}` }))];

  return (
    <Page user={user}>
      <Breadcrumbs items={crumbs} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{folder.name}</h1>
        <div className="flex flex-wrap gap-2">
          <FavouriteButton folderId={folderId} initial={Boolean(fav)} />
          <NewFolder spaceId={spaceId} parentId={folderId} />
        </div>
      </div>

      {children?.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {children.map((c) => (
            <FolderCard key={c.id} href={`/c/${spaceId}/f/${c.id}`} name={c.name} />
          ))}
        </div>
      )}

      <div className="mt-6">
        <UploadPanel folderId={folderId} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-soft">Files · {files.length}</h2>
            <div className="flex gap-1 text-sm">
              {Object.entries(SORTS).map(([key, label]) => (
                <a key={key} href={`?sort=${key}`} className={`rounded-md px-2.5 py-1 ${sort === key ? "bg-ink/5 font-medium " : "text-ink-soft"}`}>{label}</a>
              ))}
            </div>
          </div>
          {files.length ? (
            <div className="card ruled overflow-hidden">
              {files.map((f) => (
                <div key={f.id} className="flex items-center">
                  <div className="min-w-0 flex-1"><FileRow file={f} best={f.id === best} /></div>
                  {(moderator || f.uploader_id === user.id) && <DeleteFileButton fileId={f.id} name={f.name} compact />}
                </div>
              ))}
            </div>
          ) : (
            <p className="card p-6 text-sm text-ink-soft">No files here yet. Upload your notes or a link to the textbook chapter.</p>
          )}
        </section>

        <aside>
          <h2 className="section-title mb-3">Requests <span className="font-hand text-xl text-pen">— ask the class</span></h2>
          <form action={addRequest} className="card flex gap-2 p-3">
            <input type="hidden" name="folderId" value={folderId} />
            <input name="body" className="input" placeholder="Anyone have the Ch 3 summary?" maxLength={500} required />
            <button className="btn-primary shrink-0">Ask</button>
          </form>
          <ul className="mt-6 space-y-6">
            {(requests || []).map((r, i) => (
              <li key={r.id} className={`sticky-note ${r.resolved ? "opacity-60" : ""}`} style={{ transform: `rotate(${[-1.2, 0.8, -0.4, 1.1][i % 4]}deg)` }}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-hand text-[22px] leading-6">{r.body}</p>
                  {(r.user_id === user.id || moderator) && (
                    <form action={resolveRequest}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <button className="text-ink-soft hover:text-emerald-600" aria-label={r.resolved ? "Mark as open" : "Mark as solved"} title={r.resolved ? "Reopen" : "Mark solved"}>
                        <CheckCircle2 size={18} className={r.resolved ? "text-emerald-600" : ""} />
                      </button>
                    </form>
                  )}
                </div>
                <p className="meta mt-1">— {r.profiles?.name?.split(" ")[0] || "Someone"} · {timeAgo(r.created_at)}{r.resolved ? " · solved" : ""}</p>
                {r.request_replies?.length > 0 && (
                  <ul className="mt-3 space-y-2 border-l-2 border-ink/20 pl-3">
                    {r.request_replies
                      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
                      .map((rep) => (
                        <li key={rep.id} className="text-sm">
                          <span className="font-medium">{rep.profiles?.name?.split(" ")[0] || "Someone"}: </span>
                          {rep.body}
                        </li>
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
        </aside>
      </div>

      {(moderator || folder.created_by === user.id) && (
        <details className="mt-10 text-sm">
          <summary className="cursor-pointer text-ink-soft">Folder settings</summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <form action={renameFolder} className="flex gap-2">
              <input type="hidden" name="folderId" value={folderId} />
              <input name="name" defaultValue={folder.name} className="input w-56" maxLength={80} />
              <button className="btn-ghost">Rename</button>
            </form>
            {moderator && (
              <form action={deleteFolder}>
                <input type="hidden" name="folderId" value={folderId} />
                <button className="btn-danger">Delete folder and everything in it</button>
              </form>
            )}
          </div>
        </details>
      )}
    </Page>
  );
}
