import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { readContents } from "@/lib/gemini";
import { today } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export const maxDuration = 60;
const DAILY = 5;

// Finds chapters in the text of a textbook's first pages.
export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const text = String(body.text || "").slice(0, 40000);
  const manual = "Type the chapters yourself below.";
  if (text.replace(/\s/g, "").length < 200) return NextResponse.json({ error: `This looks like a scanned book, so we can't read its words. ${manual}` }, { status: 422 });
  const { data: used, error } = await db().rpc("bump_ai_usage", { p_user: user.id, p_kind: "textbook", p_day: today(), p_limit: DAILY });
  if (error || used === null) return NextResponse.json({ error: `You've added enough books for today. ${manual}` }, { status: 429 });
  try {
    const chapters = await readContents(text);
    if (!chapters.length) return NextResponse.json({ error: `We couldn't find a contents page. ${manual}` }, { status: 422 });
    return NextResponse.json({ chapters });
  } catch {
    return NextResponse.json({ error: `The AI is busy right now. ${manual}` }, { status: 503 });
  }
}
