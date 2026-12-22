import { Search } from "lucide-react";
import { mySpaceIds, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import FileRow from "@/components/FileRow";
import FolderCard from "@/components/FolderCard";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }) {
  const { q = "" } = await searchParams;
  const user = await requireUser(`/search?q=${encodeURIComponent(q)}`);
  const query = q.trim().slice(0, 100);
  const spaceIds = await mySpaceIds(user);
  let files = [];
  let folders = [];
  if (query && spaceIds.length) {
    const safe = query.replace(/[%_,()]/g, " ");
    const [byText, byName, folderHits] = await Promise.all([
      db().from("files").select("*, profiles!uploader_id(name), folders(name)").in("space_id", spaceIds).eq("status", "approved").textSearch("search", query, { type: "websearch", config: "english" }).limit(40),
      db().from("files").select("*, profiles!uploader_id(name), folders(name)").in("space_id", spaceIds).eq("status", "approved").ilike("name", `%${safe}%`).limit(20),
      db().from("folders").select("id, name, space_id").in("space_id", spaceIds).ilike("name", `%${safe}%`).limit(12),
    ]);
    const seen = new Set();
    files = [...(byName.data || []), ...(byText.data || [])].filter((f) => !seen.has(f.id) && seen.add(f.id));
    folders = folderHits.data || [];
  }
  return (
    <Page user={user}>
      <form className="relative">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input name="q" defaultValue={query} autoFocus className="input h-12 pl-11 text-base" placeholder="Search notes, chapters, topics — e.g. photosynthesis, Act 3, quadratic" />
      </form>
      {query && (
        <p className="mt-4 text-sm text-ink-soft">
          {files.length + folders.length} results for “{query}”. Search looks inside PDFs and photos the AI could read.
        </p>
      )}
      {folders.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((f) => <FolderCard key={f.id} href={`/c/${f.space_id}/f/${f.id}`} name={f.name} />)}
        </div>
      )}
      {files.length > 0 && (
        <div className="card mt-4 divide-y divide-line p-1">
          {files.map((f) => <FileRow key={f.id} file={f} showPath={f.folders?.name} />)}
        </div>
      )}
    </Page>
  );
}
