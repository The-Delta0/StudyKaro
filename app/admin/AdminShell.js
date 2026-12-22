import Link from "next/link";
import Page from "@/components/Page";

const TABS = [
  ["/admin", "Overview"],
  ["/admin/review", "Review"],
  ["/admin/users", "Users"],
  ["/admin/classes", "Classes & templates"],
];

export default function AdminShell({ user, active, pendingCount = 0, children }) {
  return (
    <Page user={user} wide>
      <h1 className="text-3xl">Admin <span className="font-hand text-2xl text-pen">the back office</span></h1>
      <nav className="mt-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm ${active === href ? "border-pen font-medium text-ink " : "border-transparent text-ink-soft hover:text-ink "}`}>
            {label}
            {href === "/admin/review" && pendingCount > 0 && <span className="ml-1.5 rounded-full bg-pen px-1.5 font-mono text-[10px] text-white">{pendingCount}</span>}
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
