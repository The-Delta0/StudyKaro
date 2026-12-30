import { requireAdmin } from "@/lib/auth";
import { formatBytes } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import AdminShell, { pendingCount } from "./AdminShell";

export const dynamic = "force-dynamic";

function Stat({ label, value, note }) {
  return (
    <div className="card p-5">
      <p className="label">{label}</p>
      <p className="mt-1 font-display text-3xl">{value}</p>
      {note && <p className="meta mt-1">{note}</p>}
    </div>
  );
}

export default async function AdminOverview() {
  const user = await requireAdmin();
  const since = new Date(Date.now() - 13 * 86400000);
  since.setHours(0, 0, 0, 0);
  const [{ count: users }, { count: spaces }, { data: files }, pending, { count: teachers }, { count: quizzes }, { count: attempts }] = await Promise.all([
    db().from("profiles").select("id", { count: "exact", head: true }),
    db().from("spaces").select("id", { count: "exact", head: true }),
    db().from("files").select("size_bytes, status, created_at, uploader_id, profiles!uploader_id(name)").neq("status", "uploading"),
    pendingCount(db),
    db().from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher"),
    db().from("quizzes").select("id", { count: "exact", head: true }).eq("status", "published"),
    db().from("quiz_attempts").select("id", { count: "exact", head: true }),
  ]);
  const all = files || [];
  const storage = all.reduce((sum, f) => sum + Number(f.size_bytes || 0), 0);
  const quota = 15 * 1024 ** 3;

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), count: 0 };
  });
  all.forEach((f) => {
    const day = days.find((d) => d.key === f.created_at.slice(0, 10));
    if (day) day.count++;
  });
  const peak = Math.max(1, ...days.map((d) => d.count));

  const byUser = {};
  all.filter((f) => f.status === "approved").forEach((f) => {
    const key = f.uploader_id || "unknown";
    byUser[key] = byUser[key] || { name: f.profiles?.name || "Unknown", count: 0, bytes: 0 };
    byUser[key].count++;
    byUser[key].bytes += Number(f.size_bytes || 0);
  });
  const top = Object.values(byUser).sort((a, b) => b.count - a.count).slice(0, 8);

  return (
    <AdminShell user={user} active="/admin" pendingCount={pending}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="People" value={users || 0} note={`${teachers || 0} teachers · ${spaces || 0} classes`} />
        <Stat label="Lessons" value={all.filter((f) => f.status === "approved").length} note={`${quizzes || 0} published quizzes · ${attempts || 0} attempts`} />
        <Stat label="Waiting for review" value={pending} />
        <Stat label="Drive storage used" value={formatBytes(storage)} note={`of 15 GB free · ${((storage / quota) * 100).toFixed(1)}%`} />
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/5">
        <div className="h-full rounded-full bg-ink/80" style={{ width: `${Math.min(100, (storage / quota) * 100)}%` }} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="card p-5">
          <h2 className="section-title">Uploads, last 14 days</h2>
          <div className="mt-4 flex h-40 items-end gap-1.5">
            {days.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${d.count}`}>
                <span className="text-[0.625rem] text-ink-soft">{d.count || ""}</span>
                <div className="w-full rounded-t-md bg-ink/80" style={{ height: `${(d.count / peak) * 100}%`, minHeight: d.count ? 4 : 1 }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[0.625rem] text-ink-soft">
            <span>{days[0].label}</span>
            <span>Today</span>
          </div>
        </section>
        <section className="card p-5">
          <h2 className="section-title">Top contributors</h2>
          <ol className="mt-3 space-y-2">
            {top.length === 0 && <li className="text-sm text-ink-soft">No uploads yet.</li>}
            {top.map((u, i) => (
              <li key={u.name + i} className="flex items-center gap-3 text-sm">
                <span className="w-5 text-ink-soft">{i + 1}</span>
                <span className="flex-1 truncate">{u.name}</span>
                <span className="text-ink-soft">{u.count} files · {formatBytes(u.bytes)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </AdminShell>
  );
}
