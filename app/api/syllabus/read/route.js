import { NextResponse } from "next/server";
import { getUser, spaceRole } from "@/lib/auth";
import { readSyllabus } from "@/lib/gemini";
import { db } from "@/lib/supabase/server";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at ~4.5 MB

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!user.isTeacher) return NextResponse.json({ error: "Only teachers can set up folders from a syllabus." }, { status: 403 });

  const form = await request.formData();
  const spaceId = String(form.get("spaceId") || "");
  if (!(await spaceRole(user, spaceId))) return NextResponse.json({ error: "Grade not found." }, { status: 404 });
  const { data: space } = await db().from("spaces").select("name").eq("id", spaceId).single();

  const file = form.get("file");
  const text = String(form.get("text") || "").trim();
  let bytes = null;
  let mimeType = null;
  if (file && typeof file === "object" && file.size) {
    mimeType = file.type || "";
    if (!(mimeType === "application/pdf" || mimeType.startsWith("image/") || mimeType === "text/plain")) {
      return NextResponse.json({ error: "Use a PDF, a photo, or paste the syllabus as text." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "That file is over 4 MB. Try a photo of each page, or paste the text instead." }, { status: 400 });
    bytes = Buffer.from(await file.arrayBuffer());
  } else if (!text) {
    return NextResponse.json({ error: "Add the syllabus file or paste its text." }, { status: 400 });
  }

  try {
    const plan = await readSyllabus({ gradeName: space.name, mimeType, bytes, text });
    if (!plan.subjects.length) return NextResponse.json({ error: plan.note || "Couldn't find any subjects or chapters in that." }, { status: 422 });
    return NextResponse.json(plan);
  } catch (error) {
    return NextResponse.json({ error: `The AI couldn't read it right now (${String(error.message).slice(0, 120)}). Try again in a minute.` }, { status: 502 });
  }
}
