import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { adminApplyTemplate, adminCreateSpace, adminUpdateSpace } from "@/app/actions";
import CopyButton from "@/components/CopyButton";
import DeleteClass from "@/components/DeleteClass";
import AdminShell, { pendingCount } from "../AdminShell";

export const dynamic = "force-dynamic";

export default async function Classes() {
  const admin = await requireAdmin();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") || "https"}://${h.get("host")}`;
  const [{ data: spaces }, pending] = await Promise.all([
    db().from("spaces").select("*, memberships(count)").order("grade", { nullsFirst: false }).order("created_at"),
    pendingCount(db),
  ]);

  return (
    <AdminShell user={admin} active="/admin/classes" pendingCount={pending}>
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="section-title">Classes</h2>
          <form action={adminCreateSpace} className="card mt-3 flex gap-2 p-3">
            <input name="name" className="input" placeholder="New class, e.g. 10-B" required maxLength={60} />
            <button className="btn-primary shrink-0">Create</button>
          </form>
          <ul className="mt-3 space-y-3">
            {(spaces || []).map((s) => {
              const link = `${origin}/join/${s.invite_code}`;
              return (
                <li key={s.id} className="card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-lg">
                      {s.name}
                      {s.is_public && <span className="ml-2 align-middle font-sans text-xs text-emerald-600">open to every student</span>}
                    </p>
                    <span className="text-xs text-ink-soft">{s.memberships?.[0]?.count ?? 0} members</span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <code className={`min-w-0 flex-1 truncate rounded-md border border-dashed border-line px-2 py-2 text-xs ${s.invite_active ? "" : "line-through opacity-50"}`}>{link}</code>
                    <CopyButton text={link} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      ["toggle-invite", s.invite_active ? "Pause invite link" : "Turn invite link on"],
                      ["new-code", "Make a new link"],
                    ].map(([action, label]) => (
                      <form key={action} action={adminUpdateSpace}>
                        <input type="hidden" name="spaceId" value={s.id} />
                        <input type="hidden" name="action" value={action} />
                        <button className="btn-ghost text-xs">{label}</button>
                      </form>
                    ))}
                  </div>
                  <DeleteClass spaceId={s.id} name={s.name} />
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h2 className="section-title">Folder template</h2>
          <p className="mt-1 text-sm text-ink-soft">Set up a whole term in one go: every subject gets a term folder with numbered chapters inside.</p>
          <form action={adminApplyTemplate} className="card mt-3 space-y-3 p-4">
            <label className="block">
              <span className="label">Class</span>
              <select name="spaceId" className="input mt-1" required>
                {(spaces || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Term name</span>
              <input name="term" className="input mt-1" placeholder="SA2" required maxLength={40} />
            </label>
            <label className="block">
              <span className="label">Subjects (comma or one per line)</span>
              <textarea name="subjects" rows={4} className="input mt-1 py-2" placeholder={"English, Maths, Physics, Chemistry, Biology, History, Geography"} required />
            </label>
            <label className="block">
              <span className="label">Chapters per subject</span>
              <input name="chapters" type="number" min="0" max="40" defaultValue="8" className="input mt-1 w-28" />
            </label>
            <button className="btn-primary">Create folders</button>
            <p className="text-xs text-ink-soft">Existing subject folders are reused, so you can run this again next term.</p>
          </form>
        </section>
      </div>
    </AdminShell>
  );
}
