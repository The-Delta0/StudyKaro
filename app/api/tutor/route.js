import { NextResponse } from "next/server";
import { getUser, spaceRole } from "@/lib/auth";
import { chapterContext, getFolder } from "@/lib/data";
import { tutorReply } from "@/lib/gemini";
import { limitsFor, useAi } from "@/lib/plans";
import { markStudyDay } from "@/lib/progress";

export const maxDuration = 60;

// One reply from the chapter tutor. The browser keeps the conversation and sends the last few turns.
export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { folderId, messages } = await request.json();
  const folder = await getFolder(folderId);
  if (!folder || !(await spaceRole(user, folder.space_id))) return NextResponse.json({ error: "Chapter not found." }, { status: 404 });
  const history = (Array.isArray(messages) ? messages : []).filter((m) => m && typeof m.content === "string" && m.content.trim()).slice(-12);
  if (!history.length || history[history.length - 1].role !== "user") return NextResponse.json({ error: "Ask a question first." }, { status: 400 });

  if (!(await useAi(user, "tutor"))) {
    return NextResponse.json({ error: `That's all ${limitsFor(user).tutor} tutor questions for today. They reset at midnight.` }, { status: 429 });
  }
  try {
    const ctx = await chapterContext(folder);
    const reply = await tutorReply({ ...ctx, history });
    await markStudyDay(user.id);
    return NextResponse.json({ reply: String(reply).slice(0, 6000) });
  } catch {
    return NextResponse.json({ error: "The tutor is busy right now. Try again in a minute." }, { status: 503 });
  }
}
