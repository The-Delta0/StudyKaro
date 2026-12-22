import Link from "next/link";
import { Clock, GraduationCap, Inbox, Star, Users } from "lucide-react";
import { setMyGrade } from "@/app/actions";
import { mySpaceIds, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";
import FolderCard from "@/components/FolderCard";
import FileRow from "@/components/FileRow";

export const dynamic = "force-dynamic";

function Section({ icon: Icon, title, children, empty }) {
  return (
    <section className="mt-10">
      <h2 className="section-title mb-2 flex items-center gap-2"><Icon size={16} className="text-pen" /> {title}</h2>
      {children || <p className="font-hand text-xl text-ink-soft">{empty}</p>}
    </section>
  );
}

export default async function Home({ searchParams }) {
  const { grade: gradeParam } = await searchParams;
  const user = await requireUser("/");
  const spaceIds = await mySpaceIds(user);
  const firstName = (user.name || "").split(" ")[0] || "there";

  const [{ data: spaces }, { data: favs }, { data: recent }, { data: viewed }] = await Promise.all([
    db().from("spaces").select("id, name, grade, is_public, memberships(count)").in("id", spaceIds.length ? spaceIds : ["00000000-0000-0000-0000-000000000000"]).order("name"),
    db().from("favourites").select("folder_id, folders(id, name, space_id, parent_id)").eq("user_id", user.id).order("created_at", { ascending: false }),
    spaceIds.length
      ? db().from("files").select("*, profiles!uploader_id(name), folders(name)").in("space_id", spaceIds).eq("status", "approved").order("created_at", { ascending: false }).limit(30)
      : { data: [] },
    db().from("file_views").select("viewed_at, files(*, folders(name))").eq("user_id", user.id).order("viewed_at", { ascending: false }).limit(6),
  ]);

  const grades = (spaces || []).filter((s) => s.grade).sort((a, b) => a.grade - b.grade);
  const groups = (spaces || []).filter((s) => !s.grade);
  const mine = grades.find((g) => g.grade === user.grade);
  // "New" shows your own grade once you've picked it.
  const newFiles = (mine ? (recent || []).filter((f) => f.space_id === mine.id) : recent || []).slice(0, 8);
  const favourites = (favs || []).filter((f) => f.folders && spaceIds.includes(f.folders.space_id));
  const recentlyViewed = (viewed || []).map((v) => v.files).filter((f) => f && f.status === "approved" && spaceIds.includes(f.space_id));

  return (
    <Page user={user}>
      <h1 className="text-3xl sm:text-4xl">
        Hey <span className="marker">{firstName}</span>
      </h1>
      <p className="mt-2 text-ink-soft">Pick up where you left off, or browse any grade.</p>

      {(!user.grade || gradeParam === "change") && grades.length > 0 && (
        <form action={setMyGrade} className="card mt-8 flex flex-wrap items-center gap-2 p-4">
          <span className="mr-2 font-hand text-2xl">Which grade are you in?</span>
          {grades.map((g) => (
            <button key={g.id} name="grade" value={g.grade} className={g.grade === user.grade ? "btn-primary" : "btn-ghost"}>{g.grade}</button>
          ))}
          {user.grade && <Link href="/" className="ml-auto text-sm text-ink-soft underline">Cancel</Link>}
        </form>
      )}

      <Section
        icon={GraduationCap}
        title={
          <>
            Grades
            {mine && gradeParam !== "change" && (
              <span className="ml-3 font-sans text-sm font-normal text-ink-soft">
                You're in {mine.name} · <Link href="/?grade=change" className="text-ballpoint underline">change</Link>
              </span>
            )}
          </>
        }
        empty="No grades set up yet."
      >
        {grades.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {grades.map((g) => (
              <FolderCard key={g.id} href={`/c/${g.id}`} name={g.name} meta={g.grade === user.grade ? "Your grade" : `${g.memberships?.[0]?.count ?? 0} students`} />
            ))}
          </div>
        ) : null}
      </Section>

      {groups.length > 0 && (
        <Section icon={Users} title="Your groups">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((s) => (
              <FolderCard key={s.id} href={`/c/${s.id}`} name={s.name} meta={`${s.memberships?.[0]?.count ?? 0} members`} />
            ))}
          </div>
        </Section>
      )}

      {favourites.length > 0 && (
        <Section icon={Star} title="Favourites">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favourites.map(({ folders: f }) => (
              <FolderCard key={f.id} href={`/c/${f.space_id}/f/${f.id}`} name={f.name} favourite />
            ))}
          </div>
        </Section>
      )}

      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section icon={Inbox} title={mine ? `New in ${mine.name}` : "New uploads"} empty="Nothing uploaded yet — be the first!">
          {newFiles?.length ? (
            <div className="card ruled overflow-hidden">
              {newFiles.map((f) => <FileRow key={f.id} file={f} showPath={f.folders?.name} />)}
            </div>
          ) : null}
        </Section>
        <Section icon={Clock} title="Recently opened" empty="Files you open will show up here.">
          {recentlyViewed.length ? (
            <div className="card ruled overflow-hidden">
              {recentlyViewed.map((f) => <FileRow key={f.id} file={f} showPath={f.folders?.name} />)}
            </div>
          ) : null}
        </Section>
      </div>

    </Page>
  );
}
