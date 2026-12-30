import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { byOrder, className } from "@/lib/data";
import { chapterProgress, chaptersUnder, rollUp } from "@/lib/progress";
import { db } from "@/lib/supabase/server";
import { deleteBook, toggleBookChapter } from "@/app/account-actions";
import Page from "@/components/Page";
import TextbookPicker from "@/components/TextbookPicker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your progress · StudyKaro" };

function Bar({ pct }) {
  return (
    <div className="h-2 rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-2 rounded-full bg-leaf" style={{ width: `${pct}%` }} />
    </div>
  );
}

export default async function Progress() {
  const user = await requireUser("/progress");
  const { data: space } = user.grade == null ? { data: null } : await db().from("spaces").select("id").eq("grade", user.grade).maybeSingle();
  const { data: subjects } = space ? await db().from("folders").select("id, name, position").eq("space_id", space.id).eq("kind", "subject") : { data: [] };
  const list = (subjects || []).sort(byOrder);
  const chapters = space ? await chaptersUnder(space.id, list.map((s) => s.id)) : {};
  const all = Object.values(chapters).flat();
  const progress = await chapterProgress(user.id, all.map((c) => c.id));
  const { data: books } = await db().from("textbooks").select("*").eq("user_id", user.id).order("created_at", { ascending: false });

  return (
    <Page user={user}>
      <h1 className="text-3xl">Your progress</h1>
      {!space && <p className="card mt-6 p-5">First <Link href="/?grade=change" className="underline">pick your class</Link>.</p>}

      {list.map((s) => {
        const items = (chapters[s.id] || []).sort(byOrder);
        const total = rollUp(items, progress);
        return (
          <details key={s.id} className="card mt-4 p-4">
            <summary className="cursor-pointer">
              <span className="flex justify-between gap-3"><span className="font-display text-lg">{s.name}</span><span className="text-sm text-ink-soft">{total.done} of {total.total} done</span></span>
              <span className="mt-2 block"><Bar pct={total.pct} /></span>
            </summary>
            <ul className="mt-4 space-y-3">
              {items.map((c) => (
                <li key={c.id}>
                  <Link href={`/c/${space.id}/f/${c.id}`} className="flex justify-between gap-3 text-sm underline">
                    <span>{c.name}</span>
                    <span className="shrink-0 text-ink-soft">{progress[c.id]?.total ? `${progress[c.id].total - progress[c.id].done} left` : "nothing added yet"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        );
      })}

      <h2 className="mt-12 text-2xl">Your textbooks</h2>
      {(books || []).map((b) => {
        const done = b.chapters.filter((c) => c.done).length;
        return (
          <section key={b.id} className="card mt-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg">{b.title}</h3>
              <span className="text-sm text-ink-soft">{done} of {b.chapters.length} done</span>
            </div>
            <div className="mt-2"><Bar pct={Math.round((done / b.chapters.length) * 100)} /></div>
            <ul className="mt-3">
              {b.chapters.map((c, i) => (
                <li key={i}>
                  <form action={toggleBookChapter}>
                    <input type="hidden" name="bookId" value={b.id} />
                    <input type="hidden" name="index" value={i} />
                    <button className="flex min-h-[44px] w-full items-center gap-3 text-left text-sm" aria-pressed={c.done}>
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border border-ink/40 ${c.done ? "bg-leaf text-paper" : ""}`} aria-hidden="true">{c.done ? "✓" : ""}</span>
                      <span className="flex-1">{c.title}</span>
                      {c.page && <span className="text-ink-soft">page {c.page}</span>}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-pen">Remove this textbook</summary>
              <form action={deleteBook} className="mt-2">
                <input type="hidden" name="bookId" value={b.id} />
                <button className="btn-danger">Yes, remove it</button>
              </form>
            </details>
          </section>
        );
      })}
      <div className="mt-4">
        <TextbookPicker spaceId={space?.id} syllabus={all.map((c) => c.name)} classLabel={user.grade == null ? "" : className(user.grade)} />
      </div>
    </Page>
  );
}
