import { notFound } from "next/navigation";
import { requireSpace, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";
import SyllabusImport from "@/components/SyllabusImport";

export const dynamic = "force-dynamic";

export default async function SyllabusPage({ params }) {
  const { spaceId } = await params;
  const user = await requireUser(`/c/${spaceId}/syllabus`);
  if (!user.isTeacher) notFound();
  await requireSpace(user, spaceId);
  const { data: space } = await db().from("spaces").select("id, name").eq("id", spaceId).maybeSingle();
  if (!space) notFound();
  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: space.name, href: `/c/${spaceId}` }, { label: "Syllabus" }]} />
      <h1 className="mt-3 text-3xl">Set up folders from the syllabus</h1>
      <p className="mt-1 max-w-xl text-ink-soft">
        Upload {space.name}'s syllabus and the AI makes a folder for every subject, term and chapter. You'll see the plan before anything is created.
      </p>
      <div className="mt-6 max-w-3xl">
        <SyllabusImport spaceId={space.id} gradeName={space.name} />
      </div>
    </Page>
  );
}
