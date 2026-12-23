import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { teacherInvite } from "@/lib/invites";
import { joinAsTeacher } from "@/app/actions";
import Page from "@/components/Page";

export const dynamic = "force-dynamic";

export default async function TeacherJoin({ params }) {
  const { code } = await params;
  const user = await requireUser(`/teach/join/${code}`);
  if (user.isTeacher) redirect("/teach");
  const invite = await teacherInvite();
  const usable = invite.code && invite.active && invite.code === code;
  return (
    <Page user={user}>
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <p className="font-hand text-2xl text-pen">you've been invited ✎</p>
        {usable ? (
          <>
            <h1 className="mt-2 text-3xl">Teach on <span className="marker">StudyKaro</span></h1>
            <p className="mt-2 text-sm text-ink-soft">
              As a teacher you can add notes, PDFs, videos, slides and worksheets to any chapter, write quizzes or have AI draft them, and set up a class from its syllabus.
            </p>
            <p className="mt-2 text-sm text-ink-soft">You're signed in as <strong>{user.email}</strong>.</p>
            <form action={joinAsTeacher.bind(null, code)} className="mt-6">
              <button className="btn-primary w-full"><GraduationCap size={16} /> Join as a teacher</button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-2 text-2xl">This teacher link doesn't work</h1>
            <p className="mt-2 text-sm text-ink-soft">It may have been paused or replaced. Ask the admin for the latest link, or <a href="/teach" className="underline">send a teacher request</a> instead.</p>
          </>
        )}
      </div>
    </Page>
  );
}
