import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatBytes, timeAgo } from "@/lib/data";
import { db } from "@/lib/supabase/server";
import { adminReview } from "@/app/actions";
import FileIcon from "@/components/FileIcon";
import StatusChip from "@/components/StatusChip";
import AdminShell, { pendingCount } from "../AdminShell";

export const dynamic = "force-dynamic";

export default async function Review({ searchParams }) {
  const { show = "pending" } = await searchParams;
  const user = await requireAdmin();
  const status = show === "rejected" ? "rejected" : "pending";
  const [{ data: files }, pending] = await Promise.all([
    db().from("files").select("*, profiles!uploader_id(name, email), spaces(name), folders(name)").eq("status", status).order("created_at", { ascending: false }).limit(100),
    pendingCount(db),
  ]);
  return (
    <AdminShell user={user} active="/admin/review" pendingCount={pending}>
      <div className="flex gap-2 text-sm">
        <Link href="?show=pending" className={status === "pending" ? "btn-primary" : "btn-ghost"}>Waiting for review</Link>
        <Link href="?show=rejected" className={status === "rejected" ? "btn-primary" : "btn-ghost"}>Blocked</Link>
      </div>
      {!files?.length && <p className="card mt-4 p-6 text-sm text-ink-soft">Nothing here. 🎉</p>}
      <ul className="mt-4 space-y-3">
        {(files || []).map((f) => (
          <li key={f.id} className="card flex flex-wrap items-start gap-4 p-4">
            <FileIcon kind={f.kind} size={44} />
            <div className="min-w-0 flex-1">
              <Link href={`/file/${f.id}`} className="flex items-center gap-2 font-medium hover:underline">{f.name} <StatusChip status={f.status} /></Link>
              <p className="text-xs text-ink-soft">
                {f.profiles?.name} ({f.profiles?.email}) · {f.spaces?.name} / {f.folders?.name} · {timeAgo(f.created_at)}
                {f.size_bytes ? ` · ${formatBytes(f.size_bytes)}` : ""}
              </p>
              {f.ai_verdict?.reason && (
                <p className="mt-2 text-sm text-ink-soft">
                  <span className="font-medium">AI: </span>
                  {f.ai_verdict.reason}
                  {typeof f.ai_verdict.confidence === "number" ? ` (${Math.round(f.ai_verdict.confidence * 100)}% sure` : ""}
                  {typeof f.ai_verdict.confidence === "number" ? `${f.ai_verdict.inspected === "name-only" ? ", judged from the name only" : ""})` : ""}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {[
                ["approve", "Approve", "btn-primary"],
                ...(status === "pending" ? [["reject", "Block", "btn-ghost"]] : []),
                ["delete", "Delete", "btn-danger"],
              ].map(([action, label, cls]) => (
                <form key={action} action={adminReview}>
                  <input type="hidden" name="fileId" value={f.id} />
                  <input type="hidden" name="action" value={action} />
                  <button className={cls}>{label}</button>
                </form>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </AdminShell>
  );
}
