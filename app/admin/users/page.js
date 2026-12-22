import { requireAdmin } from "@/lib/auth";
import { timeAgo } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { adminUpdateUser } from "@/app/actions";
import AdminShell, { pendingCount } from "../AdminShell";

export const dynamic = "force-dynamic";

export default async function Users({ searchParams }) {
  const { q = "" } = await searchParams;
  const admin = await requireAdmin();
  let query = db().from("profiles").select("*, memberships(role, space_id, spaces(name))").order("created_at", { ascending: false }).limit(200);
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,email.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const [{ data: users }, { data: uploads }, pending] = await Promise.all([
    query,
    db().from("files").select("uploader_id").neq("status", "uploading"),
    pendingCount(db),
  ]);
  const uploadCount = {};
  (uploads || []).forEach((u) => (uploadCount[u.uploader_id] = (uploadCount[u.uploader_id] || 0) + 1));

  return (
    <AdminShell user={admin} active="/admin/users" pendingCount={pending}>
      <form className="max-w-sm">
        <input name="q" defaultValue={q} className="input" placeholder="Search by name or email" />
      </form>
      <ul className="mt-4 space-y-3">
        {(users || []).map((u) => (
          <li key={u.id} className={`card p-4 ${u.banned ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{u.name} {u.banned && <span className="stamp stamp-red ml-2">Banned</span>}</p>
                <p className="text-xs text-ink-soft">{u.email} · joined {timeAgo(u.created_at)} · {uploadCount[u.id] || 0} uploads</p>
              </div>
              {u.id !== admin.id && (
                <form action={adminUpdateUser}>
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="action" value={u.banned ? "unban" : "ban"} />
                  <button className={u.banned ? "btn-ghost" : "btn-danger"}>{u.banned ? "Unban" : "Ban"}</button>
                </form>
              )}
            </div>
            {u.memberships?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {u.memberships.map((m) => (
                  <div key={m.space_id} className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs">
                    <span className="mr-1">{m.spaces?.name}</span>
                    <form action={adminUpdateUser}>
                      <input type="hidden" name="userId" value={u.id} />
                      <input type="hidden" name="spaceId" value={m.space_id} />
                      <input type="hidden" name="action" value="role" />
                      <input type="hidden" name="role" value={m.role === "moderator" ? "member" : "moderator"} />
                      <button className="underline decoration-dotted underline-offset-2" title="Switch role">{m.role}</button>
                    </form>
                    <form action={adminUpdateUser}>
                      <input type="hidden" name="userId" value={u.id} />
                      <input type="hidden" name="spaceId" value={m.space_id} />
                      <input type="hidden" name="action" value="remove" />
                      <button className="ml-1 text-pen" aria-label={`Remove from ${m.spaces?.name}`}>×</button>
                    </form>
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
