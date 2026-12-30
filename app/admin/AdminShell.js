import Link from "next/link";
import Page from "@/components/Page";
import { db } from "@/lib/supabase/server";

const TABS = [
  ["/admin", "Overview"],
  ["/admin/review", "Review"],
  ["/admin/users", "Users"],
  ["/admin/invites", "Invites"],
  ["/admin/classes", "Classes & templates"],
];

export default async function AdminShell({ user, active, pendingCount = 0, children }) {
  const { count: teacherRequests } = await db().from("profiles").select("id", { count: "exact", head: true }).not("teacher_request", "is", null);
  return (
    <Page user={user} wide>
      <h1 className="text-3xl">Admin <span className="font-hand text-2xl text-pen">the back office</span></h1>
      <nav className="mt-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${active === href ? "border-pen font-medium text-ink " : "border-transparent text-ink-soft hover:text-ink "}`}>
            {label}
            {href === "/admin/review" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-pen px-1.5 font-mono text-[0.625rem] text-white">{pendingCount}</span>}
            {href === "/admin/users" && teacherRequests > 0 && <span className="ml-1.5 rounded-full bg-leaf px-1.5 font-mono text-[0.625rem] text-white" title="Teacher requests">{teacherRequests}</span>}
          </Link>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </Page>
  );
}

export async function pendingCount(db) {
  const { count } = await db().from("files").select("id", { count: "exact", head: true }).eq("status", "pending");
  return count || 0;
}
