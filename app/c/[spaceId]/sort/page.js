import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSpace, requireUser } from "@/lib/auth";
import { folderChoices } from "@/lib/folders";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import BulkSorter from "@/components/BulkSorter";

export const dynamic = "force-dynamic";

export default async function SortPage({ params }) {
  const { spaceId } = await params;
  const user = await requireUser(`/c/${spaceId}/sort`);
  if (!user.isTeacher) notFound();
  await requireSpace(user, spaceId);
  const { data: space } = await db().from("spaces").select("id, name").eq("id", spaceId).maybeSingle();
  if (!space) notFound();
  const folders = await folderChoices(spaceId);
  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: space.name, href: `/c/${spaceId}` }, { label: "Sort my files" }]} />
      <h1 className="mt-3 text-3xl">Sort my files</h1>
      <p className="mt-1 max-w-xl text-ink-soft">The AI reads each file, checks it's school stuff, and files it in the right {space.name} chapter. If it isn't sure, it asks you.</p>
      <div className="mt-6 max-w-3xl">
        {folders.length ? (
          <BulkSorter spaceId={space.id} folders={folders} />
        ) : (
          <p className="card p-5">
            {space.name} has no folders yet, so there's nowhere to sort into.{" "}
            <Link href={`/c/${spaceId}/syllabus`} className="text-ballpoint underline">Upload the syllabus first</Link> — it takes a minute.
          </p>
        )}
      </div>
    </Page>
  );
}
