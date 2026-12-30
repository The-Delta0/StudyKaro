import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { formatBytes, timeAgo } from "@/lib/data";
import { MY_TOTAL_MB, myFolders, usedBytes } from "@/lib/mine";
import { MAX_DEPTH, canMove, childrenOf, choices, pathOf } from "@/lib/my-tree";
import { db } from "@/lib/supabase/server";
import Breadcrumbs from "./Breadcrumbs";
import FileIcon from "./FileIcon";
import FolderCard from "./FolderCard";
import MyAdd from "./MyAdd";
import MyEdit from "./MyEdit";
import Page from "./Page";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// One level of "My files": the folders and files in it, and the tools to add more.
export default async function MyShelf({ user, folderId = null }) {
  const [folders, { data: all }, used] = await Promise.all([
    myFolders(user.id),
    db().from("my_files").select("id, name, kind, size_bytes, url, folder_id, created_at").eq("user_id", user.id).eq("status", "ready").order("created_at", { ascending: false }).limit(5000),
    usedBytes(user.id),
  ]);
  const path = folderId ? pathOf(folders, folderId) : [];
  if (folderId && !path.length) notFound();
  const here = path[path.length - 1];
  const subfolders = childrenOf(folders, folderId);
  const files = (all || []).filter((f) => (f.folder_id || null) === folderId);
  const places = choices(folders);
  const inside = (id) => [plural(childrenOf(folders, id).length, "folder"), plural((all || []).filter((f) => f.folder_id === id).length, "file")].filter((t) => !t.startsWith("0 ")).join(" · ") || "Empty";

  return (
    <Page user={user}>
      {here && <Breadcrumbs items={[{ label: "My files", href: "/my" }, ...path.map((f) => ({ label: f.name, href: `/my/f/${f.id}` }))]} />}
      <h1 className={`text-3xl sm:text-4xl ${here ? "mt-3" : ""}`}>{here ? here.name : "My files"}</h1>
      {!here && <p className="mt-2 max-w-2xl text-ink-soft">Your own chapters, notes and worksheets, sorted your way. Lessons from your teachers are in <Link href="/classes" className="underline">All classes</Link>.</p>}
      <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><Lock size={14} className="shrink-0" /> Classmates and teachers can't see these. {formatBytes(used)} of {MY_TOTAL_MB} MB used.</p>

      <div className="mt-6"><MyAdd key={folderId || "top"} folderId={folderId} canNest={path.length < MAX_DEPTH} /></div>

      {subfolders.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subfolders.map((f) => <FolderCard key={f.id} href={`/my/f/${f.id}`} name={f.name} icon={!here} meta={inside(f.id)} />)}
        </div>
      )}

      {files.length > 0 && (
        <ul className="card ruled mt-6">
          {files.map((f) => (
            <li key={f.id} className="px-3 py-2.5 sm:px-4">
              <div className="flex items-center gap-3">
                <FileIcon kind={f.kind} />
                <Link href={`/my/file/${f.id}`} className="group min-w-0 flex-1">
                  <span className="block truncate font-medium group-hover:underline">{f.name}</span>
                  <span className="meta block truncate">{f.url ? new URL(f.url).hostname.replace(/^www\./, "") : formatBytes(f.size_bytes)} · {timeAgo(f.created_at)}</span>
                </Link>
              </div>
              <details className="mt-1 pl-12">
                <summary className="w-fit cursor-pointer py-1 text-sm text-ink-soft hover:text-ink">Rename, move or delete</summary>
                <div className="py-2"><MyEdit key={`${f.name}${f.folder_id}`} type="file" id={f.id} name={f.name} parentId={f.folder_id} places={places} /></div>
              </details>
            </li>
          ))}
        </ul>
      )}

      {!subfolders.length && !files.length && (
        <p className="mt-8 text-lg text-ink-soft">{here ? "This folder is empty. Upload something, or add a folder inside it." : "Nothing here yet. Start with a folder for each subject, or just upload a chapter."}</p>
      )}

      {here && (
        <details className="mt-10 text-sm">
          <summary className="cursor-pointer text-ink-soft">Rename, move or delete this folder</summary>
          <div className="mt-3"><MyEdit key={`${here.name}${here.parent_id}`} type="folder" id={here.id} name={here.name} parentId={here.parent_id} places={places.filter((p) => canMove(folders, here.id, p.id))} /></div>
        </details>
      )}
    </Page>
  );
}
