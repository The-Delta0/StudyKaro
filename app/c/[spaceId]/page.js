import Link from "next/link";
import { notFound } from "next/navigation";
import { FolderInput, FolderTree, Trophy } from "lucide-react";
import { requireSpace, requireUser } from "@/lib/auth";
import { byOrder } from "@/lib/data";
import { chapterProgress, chaptersUnder, rollUp } from "@/lib/progress";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import FolderCard from "@/components/FolderCard";
import NewFolder from "@/components/NewFolder";
import Breadcrumbs from "@/components/Breadcrumbs";
import { ProgressRing } from "@/components/Progress";

export const dynamic = "force-dynamic";

export default async function ClassPage({ params }) {
  const { spaceId } = await params;
  const user = await requireUser(`/c/${spaceId}`);
  await requireSpace(user, spaceId);
  const { data: space } = await db().from("spaces").select("*").eq("id", spaceId).maybeSingle();
  if (!space) notFound();
  const { data: roots } = await db().from("folders").select("id, name, kind, position").eq("space_id", spaceId).is("parent_id", null);
  const subjects = (roots || []).filter((f) => f.kind !== "inbox").sort(byOrder);
  const inbox = (roots || []).find((f) => f.kind === "inbox");
  const chapters = await chaptersUnder(spaceId, subjects.map((s) => s.id));
  const progress = await chapterProgress(user.id, Object.values(chapters).flat().map((c) => c.id));
  const overall = rollUp(Object.values(chapters).flat(), progress);

  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: "Classes", href: "/classes" }, { label: space.name }]} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ProgressRing pct={overall.pct} size={64} />
          <div>
            <h1 className="text-3xl sm:text-4xl">{space.name}</h1>
            <p className="meta mt-1">{subjects.length} subjects · {Object.values(chapters).flat().length} chapters · {overall.done}/{overall.total} done</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/c/${spaceId}/leaderboard`} className="btn-ghost"><Trophy size={16} /> Leaderboard</Link>
          {user.isTeacher && (
            <>
              <Link href={`/c/${spaceId}/sort`} className="btn-ghost"><FolderInput size={16} /> Sort files</Link>
              <Link href={`/c/${spaceId}/syllabus`} className="btn-ghost"><FolderTree size={16} /> From syllabus</Link>
              <NewFolder spaceId={spaceId} label="New subject" />
            </>
          )}
        </div>
      </div>

      {subjects.length ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => {
            const p = rollUp(chapters[s.id] || [], progress);
            const n = (chapters[s.id] || []).length;
            return <FolderCard key={s.id} href={`/c/${spaceId}/f/${s.id}`} name={s.name} icon meta={`${n} chapter${n === 1 ? "" : "s"}${p.total ? ` · ${p.total} lessons & quizzes` : ""}`} progress={p.pct} />;
          })}
        </div>
      ) : (
        <p className="mt-8 font-hand text-2xl text-ink-soft">
          No subjects yet.{" "}
          {user.isTeacher ? (
            <Link href={`/c/${spaceId}/syllabus`} className="text-ballpoint underline">Upload the syllabus</Link>
          ) : (
            "Your teachers are setting this class up — check back soon."
          )}
        </p>
      )}

      {inbox && user.isTeacher && (
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FolderCard href={`/c/${spaceId}/f/${inbox.id}`} name="Unsorted" meta="Files waiting to be filed (teachers only)" />
        </div>
      )}
    </Page>
  );
}
