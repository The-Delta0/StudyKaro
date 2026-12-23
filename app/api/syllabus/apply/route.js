import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getUser, spaceRole } from "@/lib/auth";
import { applyFolderPlan } from "@/lib/folders";

export const maxDuration = 60;

const tidy = (s, max) => String(s || "").trim().replace(/\s+/g, " ").slice(0, max);

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!user.isTeacher) return NextResponse.json({ error: "Only teachers can set up folders from a syllabus." }, { status: 403 });

  const { spaceId, subjects } = await request.json();
  if (!(await spaceRole(user, spaceId))) return NextResponse.json({ error: "Grade not found." }, { status: 404 });

  // Re-check the shape: the browser could send anything.
  const plan = (Array.isArray(subjects) ? subjects : []).slice(0, 25).map((s) => ({
    name: tidy(s?.name, 60),
    terms: (Array.isArray(s?.terms) ? s.terms : []).slice(0, 6).map((t) => ({
      name: tidy(t?.name, 40),
      chapters: (Array.isArray(t?.chapters) ? t.chapters : []).map((c) => tidy(c, 80)).filter(Boolean).slice(0, 60),
    })),
  })).filter((s) => s.name);
  if (!plan.length) return NextResponse.json({ error: "Nothing to create." }, { status: 400 });

  try {
    const counts = await applyFolderPlan(spaceId, user.id, plan);
    revalidatePath(`/c/${spaceId}`, "layout");
    return NextResponse.json(counts);
  } catch (error) {
    return NextResponse.json({ error: String(error.message || error) }, { status: 500 });
  }
}
