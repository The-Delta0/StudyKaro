import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getUser, spaceRole } from "@/lib/auth";
import { folderPath, getFolder } from "@/lib/data";
import { checkUpload } from "@/lib/gemini";
import { embedFor, isType } from "@/lib/materials";
import { db } from "@/lib/supabase/server";

export const maxDuration = 30;

// Adds a web link: a YouTube/Vimeo lesson or a 3D model plays inside StudyKaro; anything else opens in a new tab.
export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!user.isTeacher) return NextResponse.json({ error: "Only teachers can add materials." }, { status: 403 });
  const { folderId, url, name, description, materialType } = await request.json();
  const folder = await getFolder(folderId);
  if (!folder || !(await spaceRole(user, folder.space_id))) return NextResponse.json({ error: "Chapter not found." }, { status: 404 });

  let parsed;
  try {
    parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
  } catch {
    return NextResponse.json({ error: "That doesn't look like a valid link." }, { status: 400 });
  }
  const embed = embedFor(parsed.href);
  const title = String(name || (embed ? `${embed.provider} lesson` : parsed.hostname)).slice(0, 150);
  const path = (await folderPath(folder)).map((f) => f.name).join(" / ");
  const result = await checkUpload({ name: title, description, mimeType: "text/uri-list", folderPath: path, url: parsed.href });
  const type = isType(materialType) ? materialType : embed ? "video" : isType(result.verdict?.material_type) ? result.verdict.material_type : "notes";

  const { error } = await db().from("files").insert({
    folder_id: folder.id,
    space_id: folder.space_id,
    uploader_id: user.id,
    name: title,
    description: String(description || "").slice(0, 300) || null,
    kind: embed ? "video" : "link",
    material_type: type,
    url: parsed.href,
    status: "approved",
    ai_verdict: result.verdict,
    extracted_text: result.excerpt || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath(`/c/${folder.space_id}/f/${folder.id}`);
  return NextResponse.json({ status: "approved", reason: "" });
}
