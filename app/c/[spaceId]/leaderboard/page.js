import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";
import { requireSpace, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { setLeaderboard } from "@/app/actions";
import Page from "@/components/Page";
import Breadcrumbs from "@/components/Breadcrumbs";

export const dynamic = "force-dynamic";

const MEDALS = ["#e8b923", "#a8b2bd", "#c98a4b"];

export default async function LeaderboardPage({ params, searchParams }) {
  const { spaceId } = await params;
  const { p = "month" } = await searchParams;
  const user = await requireUser(`/c/${spaceId}/leaderboard`);
  await requireSpace(user, spaceId);
  const { data: space } = await db().from("spaces").select("id, name").eq("id", spaceId).maybeSingle();
  if (!space) notFound();
  const since = p === "all" ? "2000-01-01T00:00:00Z" : p === "week" ? new Date(Date.now() - 7 * 864e5).toISOString() : new Date(Date.now() - 30 * 864e5).toISOString();
  const { data: board } = await db().rpc("class_leaderboard", { p_space: spaceId, p_since: since });
  const ids = (board || []).map((b) => b.user_id);
  const { data: people } = ids.length ? await db().from("profiles").select("id, name, avatar_url").in("id", ids) : { data: [] };
  const who = Object.fromEntries((people || []).map((x) => [x.id, x]));

  return (
    <Page user={user}>
      <Breadcrumbs items={[{ label: space.name, href: `/c/${spaceId}` }, { label: "Leaderboard" }]} />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl sm:text-4xl"><Trophy className="text-[#b7791f]" /> {space.name} leaderboard</h1>
          <p className="mt-1 text-sm text-ink-soft">10 points for each quiz (times your best score) and 2 for every lesson you finish.</p>
        </div>
        <div className="flex gap-1 text-sm">
          {[["week", "This week"], ["month", "This month"], ["all", "All time"]].map(([k, l]) => (
            <Link key={k} href={`?p=${k}`} className={`rounded-md px-3 py-1.5 ${p === k ? "bg-ink text-paper" : "text-ink-soft hover:bg-ink/5"}`}>{l}</Link>
          ))}
        </div>
      </div>
      {board?.length ? (
        <ol className="card ruled mt-6 overflow-hidden">
          {board.map((b, k) => (
            <li key={b.user_id} className={`flex items-center gap-3 px-4 py-3 ${b.user_id === user.id ? "bg-hi/25" : ""}`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm" style={k < 3 ? { background: MEDALS[k], color: "#1d1a14" } : {}}>{k + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{b.user_id === user.id ? "You" : who[b.user_id]?.name || "Student"}</span>
              <span className="font-mono text-sm">{b.points} pts</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-8 font-hand text-2xl text-ink-soft">Nobody on the board yet — finish a lesson or a quiz to be first.</p>
      )}
      <form action={setLeaderboard} className="mt-8 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
        <input type="hidden" name="show" value={user.on_leaderboard ? "0" : "1"} />
        {user.on_leaderboard ? "Your name shows on leaderboards." : "You're hidden from leaderboards."}
        <button className="btn-ghost">{user.on_leaderboard ? "Hide me" : "Show me again"}</button>
      </form>
    </Page>
  );
}
