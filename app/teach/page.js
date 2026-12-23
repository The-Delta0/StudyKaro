import Link from "next/link";
import { CheckCircle2, Clock, PencilLine } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { timeAgo } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { requestTeacher } from "@/app/actions";
import Page from "@/components/Page";

export const dynamic = "force-dynamic";

export default async function TeachPage({ searchParams }) {
  const user = await requireUser("/teach");
  const welcome = (await searchParams)?.welcome === "1";

  if (user.isTeacher) {
    const [{ data: drafts }, { data: classes }] = await Promise.all([
      db().from("quizzes").select("id, title, updated_at, spaces(name)").eq("status", "draft").order("updated_at", { ascending: false }).limit(20),
      db().from("spaces").select("id, name").not("grade", "is", null).order("grade"),
    ]);
    return (
      <Page user={user}>
        <h1 className="text-3xl sm:text-4xl">Teaching</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">Open any class → subject → chapter, then use <strong>Teacher tools</strong> to upload notes, PDFs, videos, slides and worksheets, or to write and AI-draft quizzes. Start a new class from its syllabus to get every chapter set up at once.</p>
        <div className={`card mt-6 p-5 ${welcome ? "ring-2 ring-hi" : ""}`}>
          {welcome && <p className="font-hand text-2xl text-pen">welcome, you're a teacher now ✎</p>}
          <h2 className="font-display text-xl">Getting started</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
            <li><strong>Set up a class.</strong> Open the class below and press <em>From syllabus</em>. Upload the syllabus PDF or a photo of it, check the subjects and chapters the AI found, then create them all at once.</li>
            <li><strong>Add materials.</strong> Open a chapter, expand <em>Teacher tools</em> and upload notes, PDFs, slides or worksheets, or paste a YouTube, Vimeo or 3D (Sketchfab) link. Leave the type on "Let AI decide" if you like.</li>
            <li><strong>Got a pile of files?</strong> Use <em>Sort files</em> on the class page and the AI files each one into the right chapter.</li>
            <li><strong>Make quizzes.</strong> In a chapter, press <em>Draft a quiz with AI</em> (or write one yourself), check the answers, then publish. Students only see published quizzes.</li>
            <li><strong>Answer students.</strong> Questions students ask at the bottom of a chapter show up there for you to reply to.</li>
          </ol>
        </div>
        <h2 className="section-title mt-8">Quiz drafts</h2>
        {drafts?.length ? (
          <ul className="card ruled mt-3 overflow-hidden">
            {drafts.map((d) => (
              <li key={d.id}><Link href={`/quiz/${d.id}/edit`} className="flex items-center gap-3 px-4 py-3 hover:bg-hi/10"><PencilLine size={16} className="text-ink-soft" /><span className="min-w-0 flex-1 truncate">{d.title}</span><span className="meta">{d.spaces?.name} · {timeAgo(d.updated_at)}</span></Link></li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 font-hand text-xl text-ink-soft">No drafts. Everything's published.</p>
        )}
        <h2 className="section-title mt-8">Classes</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(classes || []).map((c) => <Link key={c.id} href={`/c/${c.id}`} className="btn-ghost">{c.name}</Link>)}
        </div>
      </Page>
    );
  }

  return (
    <Page user={user}>
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl sm:text-4xl">Teacher access</h1>
        <p className="mt-2 text-ink-soft">Teachers add lessons, videos, worksheets and quizzes for their classes. An admin checks every request.</p>
        {user.teacher_request ? (
          <div className="card mt-6 p-5">
            <p className="flex items-center gap-2 font-medium"><Clock size={16} className="text-[#b7791f]" /> Request sent {timeAgo(user.teacher_requested_at)}</p>
            <p className="mt-2 text-sm text-ink-soft">“{user.teacher_request}”</p>
            <p className="mt-3 text-sm">You'll get teacher tools as soon as an admin approves it.</p>
          </div>
        ) : (
          <form action={requestTeacher} className="card mt-6 space-y-3 p-5">
            <label className="block">
              <span className="label">Tell us who you are</span>
              <textarea name="note" required maxLength={400} rows={4} className="input mt-1 min-h-[110px] py-2" placeholder="e.g. Physics teacher at DPS Dubai, Classes 9 and 10" />
            </label>
            <button className="btn-primary"><CheckCircle2 size={16} /> Send request</button>
          </form>
        )}
      </div>
    </Page>
  );
}
