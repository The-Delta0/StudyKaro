import { notFound } from "next/navigation";
import { Download, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { formatBytes, timeAgo } from "@/lib/data";
import { embedFor } from "@/lib/materials";
import { canShow, myFile, myFolders } from "@/lib/mine";
import { choices, pathOf } from "@/lib/my-tree";
import Breadcrumbs from "@/components/Breadcrumbs";
import MyEdit from "@/components/MyEdit";
import Page from "@/components/Page";

export const dynamic = "force-dynamic";
export const metadata = { title: "My files · StudyKaro" };

export default async function MyFilePage({ params }) {
  const { fileId } = await params;
  const user = await requireUser(`/my/file/${fileId}`);
  const [file, folders] = await Promise.all([myFile(user.id, fileId), myFolders(user.id)]);
  if (!file) notFound();
  const src = `/api/my/file/${file.id}`;
  const embed = file.url ? embedFor(file.url) : null;
  const show = !file.url && canShow(file.mime_type);
  const back = file.folder_id ? `/my/f/${file.folder_id}` : "/my";

  return (
    <Page user={user} wide>
      <Breadcrumbs items={[{ label: "My files", href: "/my" }, ...pathOf(folders, file.folder_id).map((f) => ({ label: f.name, href: `/my/f/${f.id}` })), { label: file.name }]} />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words font-sans text-xl font-semibold tracking-tight sm:text-2xl">{file.name}</h1>
          <p className="mt-0.5 text-sm text-ink-soft">{file.url ? "Link" : formatBytes(file.size_bytes)} · added {timeAgo(file.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {show && <a href={src} className="btn-ghost" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open full screen</a>}
          {file.url ? <a href={file.url} className="btn-ghost" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open</a> : <a href={`${src}?download`} className="btn-ghost"><Download size={16} /> Download</a>}
        </div>
      </div>

      <div className="card mt-5 overflow-hidden">
        {embed && <iframe src={embed.src} title={file.name} className="aspect-video w-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />}
        {show && file.kind === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={file.name} className="mx-auto max-h-[80vh] w-auto" />
        )}
        {show && file.kind === "video" && <video src={src} controls className="mx-auto max-h-[80vh] w-full" />}
        {show && !["image", "video"].includes(file.kind) && <iframe src={src} title={file.name} className="h-[78vh] w-full bg-ink/5" />}
        {!embed && !show && <p className="p-10 text-center text-ink-soft">{file.url ? "This opens on another website." : "This type of file can't be shown here. Download it to open it."}</p>}
      </div>

      <details className="card mt-6 p-4">
        <summary className="cursor-pointer font-medium">Rename, move or delete</summary>
        <div className="mt-3"><MyEdit key={`${file.name}${file.folder_id}`} type="file" id={file.id} name={file.name} parentId={file.folder_id} places={choices(folders)} after={back} /></div>
      </details>
    </Page>
  );
}
