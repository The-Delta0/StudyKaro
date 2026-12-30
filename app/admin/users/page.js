import { isAdminEmail, requireAdmin } from "@/lib/auth";
import { timeAgo } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { adminUpdateUser } from "@/app/actions";
import { adminApprove, adminRequireApproval, adminSetRole } from "@/app/account-actions";
import AdminShell, { pendingCount } from "../AdminShell";

export const dynamic = "force-dynamic";

function Act({ userId, action, children, className = "btn-ghost" }) {
  return (
    <form action={adminUpdateUser}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="action" value={action} />
      <button className={className}>{children}</button>
    </form>
  );
}

function Role({ userId, role, children }) {
  return (
    <form action={adminSetRole}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={role} />
      <button className="btn-ghost">{children}</button>
    </form>
  );
}

export default async function Users({ searchParams }) {
  const { q = "", role = "all" } = await searchParams;
  const admin = await requireAdmin();
  let query = db().from("profiles").select("*").order("created_at", { ascending: false }).limit(300);
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,email.ilike.%${q.replace(/[%,()]/g, "")}%`);
  if (role === "teacher") query = query.eq("role", "teacher");
  const [{ data: users }, { data: requests }, { data: done }, pending, { data: gate }, { data: history, error: noUpdate }] = await Promise.all([
    query,
    db().from("profiles").select("*").not("teacher_request", "is", null).order("teacher_requested_at"),
    db().from("completions").select("user_id"),
    pendingCount(db),
    db().from("app_settings").select("value").eq("key", "require_approval").maybeSingle(),
    db().from("role_changes").select("id, old_role, new_role, changed_at, who:profiles!role_changes_changed_by_fkey(name), person:profiles!role_changes_target_fkey(name)").order("changed_at", { ascending: false }).limit(10),
  ]);
  const gated = gate?.value === "true";
  const lessons = {};
  (done || []).forEach((d) => (lessons[d.user_id] = (lessons[d.user_id] || 0) + 1));

  return (
    <AdminShell user={admin} active="/admin/users" pendingCount={pending}>
      {noUpdate && <p className="card mb-4 border-pen p-4 text-sm text-pen">Run supabase/migrations/005_accounts.sql in Supabase first. Making admins and approving people won't work until you do.</p>}
      {!noUpdate && <form action={adminRequireApproval} className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <p className="min-w-0 flex-1 text-sm">
          <strong>Approve new people: {gated ? "On" : "Off"}.</strong> {gated ? "New sign-ups wait until you let them in." : "Anyone with a Google account can sign in."}
        </p>
        <input type="hidden" name="value" value={gated ? "false" : "true"} />
        <button className="btn-primary">{gated ? "Turn off" : "Turn on"}</button>
      </form>}

      {requests?.length > 0 && (
        <section className="mb-8">
          <h2 className="section-title mb-3">Teacher requests · {requests.length}</h2>
          <ul className="space-y-3">
            {requests.map((u) => (
              <li key={u.id} className="sticky-note">
                <p className="font-medium">{u.name} <span className="text-sm font-normal text-ink-soft">· {u.email} · {timeAgo(u.teacher_requested_at)}</span></p>
                <p className="mt-1 font-hand text-xl leading-6">“{u.teacher_request}”</p>
                <div className="mt-3 flex gap-2">
                  <Act userId={u.id} action="make-teacher" className="btn-primary">Approve as teacher</Act>
                  <Act userId={u.id} action="decline-teacher">Decline</Act>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="flex max-w-md gap-2">
        <input name="q" defaultValue={q} className="input" placeholder="Search by name or email" />
        <select name="role" defaultValue={role} className="input w-auto">
          <option value="all">Everyone</option>
          <option value="teacher">Teachers</option>
        </select>
        <button className="btn-ghost">Go</button>
      </form>
      <ul className="mt-4 space-y-3">
        {(users || []).map((u) => {
          const isOwner = isAdminEmail(u.email);
          const isAdmin = isOwner || u.role === "admin";
          const label = isAdmin ? "Admin" : u.role === "teacher" ? "Teacher" : "Student";
          return (
            <li key={u.id} className={`card p-4 ${u.banned ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {u.name} <span className={`stamp ml-2 ${isAdmin ? "stamp-red" : u.role === "teacher" ? "stamp-green" : "stamp-grey"}`}>{label}</span>
                    {u.banned && <span className="stamp stamp-red ml-2">Banned</span>}
                    {u.approved === false && <span className="stamp stamp-amber ml-2">Waiting</span>}
                  </p>
                  <p className="text-xs text-ink-soft">{u.email} · joined {timeAgo(u.created_at)} · {lessons[u.id] || 0} lessons finished</p>
                </div>
                {u.approved === false && !isAdmin && (
                  <form action={adminApprove}>
                    <input type="hidden" name="userId" value={u.id} />
                    <button className="btn-primary">Let in</button>
                  </form>
                )}
                {!isOwner && u.id !== admin.id && (isAdmin ? <Role userId={u.id} role="student">Remove admin</Role> : <Role userId={u.id} role="admin">Make admin</Role>)}
                {!isAdmin && (u.role === "teacher" ? <Act userId={u.id} action="make-student">Remove teacher access</Act> : <Act userId={u.id} action="make-teacher">Make teacher</Act>)}
                {u.id !== admin.id && !isAdmin && <Act userId={u.id} action={u.banned ? "unban" : "ban"} className={u.banned ? "btn-ghost" : "btn-danger"}>{u.banned ? "Unban" : "Ban"}</Act>}
              </div>
            </li>
          );
        })}
      </ul>
      {history?.length > 0 && (
        <section className="mt-8">
          <h2 className="section-title mb-3">Recent role changes</h2>
          <ul className="card ruled">
            {history.map((h) => (
              <li key={h.id} className="px-4 py-2.5 text-sm">
                {h.who?.name || "Someone"} changed {h.person?.name || "a removed account"} from {h.old_role} to {h.new_role} · {timeAgo(h.changed_at)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </AdminShell>
  );
}
