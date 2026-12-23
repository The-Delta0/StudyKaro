import { headers } from "next/headers";
import Link from "next/link";
import { GraduationCap, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { className } from "@/lib/data";
import { teacherInvite } from "@/lib/invites";
import { db } from "@/lib/supabase/server";
import { adminTeacherInvite, adminUpdateSpace } from "@/app/actions";
import CopyButton from "@/components/CopyButton";
import AdminShell, { pendingCount } from "../AdminShell";

export const dynamic = "force-dynamic";

function LinkRow({ link, active }) {
  return (
    <div className="flex items-center gap-2">
      <code className={`min-w-0 flex-1 truncate rounded-md border border-dashed border-line px-2 py-2 text-xs ${active ? "" : "line-through opacity-50"}`}>{link}</code>
      <CopyButton text={link} />
    </div>
  );
}

export default async function Invites() {
  const admin = await requireAdmin();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") || "https"}://${h.get("host")}`;
  const [invite, { data: classes }, { count: teachers }, pending] = await Promise.all([
    teacherInvite(),
    db().from("spaces").select("id, name, grade, invite_code, invite_active, memberships(count)").not("grade", "is", null).order("grade"),
    db().from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher"),
    pendingCount(db),
  ]);
  const teacherLink = invite.code ? `${origin}/teach/join/${invite.code}` : null;

  return (
    <AdminShell user={admin} active="/admin/invites" pendingCount={pending}>
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="section-title flex items-center gap-2"><GraduationCap size={18} /> Invite teachers</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Anyone who opens this link and signs in with Google becomes a teacher straight away, with no approval step. Only send it to teachers you trust, and make a new link if it gets shared around.
          </p>
          <div className="card mt-3 space-y-3 p-4">
            {teacherLink ? <LinkRow link={teacherLink} active={invite.active} /> : <p className="text-sm text-pen">Run migration 004 in Supabase to turn this on.</p>}
            <div className="flex flex-wrap gap-2">
              {[
                ["toggle", invite.active ? "Pause link" : "Turn link on"],
                ["new-code", "Make a new link (old one stops working)"],
              ].map(([action, label]) => (
                <form key={action} action={adminTeacherInvite}>
                  <input type="hidden" name="action" value={action} />
                  <button className="btn-ghost text-xs">{label}</button>
                </form>
              ))}
            </div>
            <p className="meta">
              {teachers || 0} teacher{teachers === 1 ? "" : "s"} so far. Remove or add teachers in <Link href="/admin/users" className="underline">Users</Link>.
            </p>
          </div>

          <h2 className="section-title mt-8">Other ways in</h2>
          <ul className="card mt-3 space-y-2 p-4 text-sm">
            <li><strong>Students without a link</strong> can just open <code>{origin}</code>, sign in with Google and pick their class.</li>
            <li><strong>Teachers without a link</strong> can send a request from <code>{origin}/teach</code>; it shows up in Users for you to approve.</li>
          </ul>
        </section>

        <section>
          <h2 className="section-title flex items-center gap-2"><Users size={18} /> Invite students</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Each class has its own link. A student who opens it and signs in lands straight in that class, and it becomes their class on the dashboard.
          </p>
          <ul className="mt-3 space-y-3">
            {(classes || []).map((c) => (
              <li key={c.id} className="card space-y-2 p-3">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg">{c.name || className(c.grade)}</p>
                  <span className="meta">{c.memberships?.[0]?.count ?? 0} members</span>
                </div>
                <LinkRow link={`${origin}/join/${c.invite_code}`} active={c.invite_active} />
                <div className="flex flex-wrap gap-2">
                  {[
                    ["toggle-invite", c.invite_active ? "Pause" : "Turn on"],
                    ["new-code", "New link"],
                  ].map(([action, label]) => (
                    <form key={action} action={adminUpdateSpace}>
                      <input type="hidden" name="spaceId" value={c.id} />
                      <input type="hidden" name="action" value={action} />
                      <button className="btn-ghost text-xs">{label}</button>
                    </form>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
