import Link from "next/link";
import { notFound } from "next/navigation";
import { FolderInput, FolderTree } from "lucide-react";
import { UNSORTED } from "@/lib/folders";
import { requireSpace, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import FolderCard from "@/components/FolderCard";
import NewFolder from "@/components/NewFolder";
import Breadcrumbs from "@/components/Breadcrumbs";

export const dynamic = "force-dynamic";

export default async function SpacePage({ params }) {
  const { spaceId } = await params;
  const user = await requireUser(`/c/${spaceId}`);
  await requireSpace(user, spaceId);
  const { data: space } = await db().from("spaces").select("*").eq("id", spaceId).maybeSingle();
  if (!space) notFound();
  const [{ data: all }, { data: favs }] = await Promise.all([
    db().from("folders").select("id, name, parent_id").eq("space_id", spaceId).order("name"),
    db().from("favourites").select("folder_id").eq("user_id", user.id),
  ]);
  const childCount = {};
  (all || []).forEach((f) => f.parent_id && (childCount[f.parent_id] = (childCount[f.parent_id] || 0) + 1));
  const roots = (all || []).filter((f) => !f.parent_id);
  const subjects = roots.filter((f) => f.name !== UNSORTED);
  const unsorted = roots.find((f) => f.name === UNSORTED);
  const favIds = new Set((favs || []).map((f) => f.folder_id));

  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: space.name }]} />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">{space.name}</h1>
          <p className="meta mt-1 uppercase tracking-wider">Subjects</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/c/${spaceId}/sort`} className="btn-primary"><FolderInput size={16} /> Sort my files</Link>
          <Link href={`/c/${spaceId}/syllabus`} className="btn-ghost"><FolderTree size={16} /> Folders from syllabus</Link>
          <NewFolder spaceId={spaceId} label="New subject" />
        </div>
      </div>
      {subjects?.length ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <FolderCard key={s.id} href={`/c/${spaceId}/f/${s.id}`} name={s.name} meta={`${childCount[s.id] || 0} folders`} favourite={favIds.has(s.id)} />
          ))}
        </div>
      ) : (
        <p className="mt-6 font-hand text-2xl text-ink-soft">
          No subjects yet. <Link href={`/c/${spaceId}/syllabus`} className="text-ballpoint underline">Upload the syllabus</Link> and the folders make themselves.
        </p>
      )}
      {unsorted && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FolderCard href={`/c/${spaceId}/f/${unsorted.id}`} name={UNSORTED} meta="Files waiting to be filed" />
        </div>
      )}
    </Page>
  );
}
