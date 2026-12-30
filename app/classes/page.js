import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { STAGES } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import Page from "@/components/Page";

export const dynamic = "force-dynamic";

const TONES = ["#ecd29a", "#c9dcc0", "#c7d9ea", "#efc6bd", "#d9cde8"];

export default async function ClassesPage() {
  const user = await requireUser("/classes");
  const [{ data: classes }, { data: folders }, { data: files }] = await Promise.all([
    db().from("spaces").select("id, name, grade").not("grade", "is", null).order("grade"),
    db().from("folders").select("space_id, kind"),
    db().from("files").select("space_id").eq("status", "approved"),
  ]);
  const count = (rows, id, kind) => (rows || []).filter((r) => r.space_id === id && (!kind || r.kind === kind)).length;

  return (
    <Page user={user}>
      <h1 className="text-3xl sm:text-4xl">All classes</h1>
      <p className="mt-2 text-ink-soft">Every class from KG to Class 12. Pick one to see the chapters, notes, worksheets and tests your teachers have added.</p>
      {STAGES.map(([stage, grades], si) => {
        const list = (classes || []).filter((c) => grades.includes(c.grade));
        if (!list.length) return null;
        return (
          <section key={stage} className="mt-9">
            <h2 className="section-title mb-3">{stage}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {list.map((c) => {
                const subjects = count(folders, c.id, "subject");
                const lessons = count(files, c.id);
                return (
                  <Link key={c.id} href={`/c/${c.id}`} className={`card relative overflow-hidden p-4 transition-transform hover:-translate-y-0.5 ${c.grade === user.grade ? "ring-2 ring-ink" : ""}`}>
                    <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: TONES[si % TONES.length] }} />
                    <span className="block font-display text-2xl">{c.name}</span>
                    <span className="meta mt-1 block">{subjects} subjects · {lessons} lessons</span>
                    {c.grade === user.grade && <span className="mt-2 inline-block font-hand text-lg leading-none text-pen">your class</span>}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </Page>
  );
}
