import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { joinSpace } from "@/app/actions";
import Page from "@/components/Page";

export default async function JoinPage({ params }) {
  const { code } = await params;
  const user = await requireUser(`/join/${code}`);
  const { data: space } = await db().from("spaces").select("id, name, invite_active").eq("invite_code", code).maybeSingle();
  if (space && !user.isAdmin) {
    const { data: member } = await db().from("memberships").select("space_id").eq("space_id", space.id).eq("user_id", user.id).maybeSingle();
    if (member) redirect(`/c/${space.id}`);
  }
  const usable = space && space.invite_active;
  return (
    <Page user={user}>
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="font-hand text-2xl text-pen">you've been invited ✎</p>
        {usable ? (
          <>
            <h1 className="mt-2 text-3xl">Join <span className="marker">{space.name}</span></h1>
            <p className="mt-2 text-sm text-ink-soft">You'll get this class's lessons, notes, videos and quizzes, plus an AI tutor for every chapter. It becomes your class on the dashboard.</p>
            <form action={joinSpace.bind(null, code)} className="mt-6">
              <button className="btn-primary w-full">Join class</button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-2 text-2xl">This invite link doesn't work</h1>
            <p className="mt-2 text-sm text-ink-soft">It may have expired or been replaced. Ask your teacher for the latest link, or open StudyKaro and pick your class yourself.</p>
          </>
        )}
      </div>
    </Page>
  );
}
