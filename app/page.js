import Link from "next/link";
import { Clock, Inbox, Star, Users } from "lucide-react";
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

export default async function Home() {
  const user = await requireUser("/");
  const spaceIds = await mySpaceIds(user);
  const firstName = (user.name || "").split(" ")[0] || "there";

  const [{ data: spaces }, { data: favs }, { data: recent }, { data: viewed }] = await Promise.all([
    db().from("spaces").select("id, name, memberships(count)").in("id", spaceIds.length ? spaceIds : ["00000000-0000-0000-0000-000000000000"]).order("name"),
    db().from("favourites").select("folder_id, folders(id, name, space_id, parent_id)").eq("user_id", user.id).order("created_at", { ascending: false }),
    spaceIds.length
      ? db().from("files").select("*, profiles!uploader_id(name), folders(name)").in("space_id", spaceIds).eq("status", "approved").order("created_at", { ascending: false }).limit(8)
      : { data: [] },
    db().from("file_views").select("viewed_at, files(*, folders(name))").eq("user_id", user.id).order("viewed_at", { ascending: false }).limit(6),
  ]);

  const favourites = (favs || []).filter((f) => f.folders && spaceIds.includes(f.folders.space_id));
  const recentlyViewed = (viewed || []).map((v) => v.files).filter((f) => f && f.status === "approved" && spaceIds.includes(f.space_id));

  return (
    <Page user={user}>
      <h1 className="text-3xl sm:text-4xl">
        Hey <span className="marker">{firstName}</span>
      </h1>
      <p className="mt-2 text-ink-soft">Pick up where you left off, or see what your class just added.</p>

      <Section icon={Users} title="Your classes" empty="You haven't joined a class yet. Ask a classmate for the invite link.">
        {spaces?.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {spaces.map((s) => (
              <FolderCard key={s.id} href={`/c/${s.id}`} name={s.name} meta={`${s.memberships?.[0]?.count ?? 0} members`} />
            ))}
          </div>
        ) : null}
      </Section>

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
        <Section icon={Inbox} title="New in your classes" empty="Nothing uploaded yet — be the first!">
          {recent?.length ? (
            <div className="card ruled overflow-hidden">
              {recent.map((f) => <FileRow key={f.id} file={f} showPath={f.folders?.name} />)}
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
      {user.isAdmin && !spaces?.length && (
        <p className="mt-8 text-sm text-ink-soft">
          You're an admin — <Link href="/admin/classes" className="text-ballpoint underline">create your first class</Link> to get an invite link.
        </p>
      )}
    </Page>
  );
}
