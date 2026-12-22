import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getUser, spaceRole } from "@/lib/auth";
import { folderPath, getFolder } from "@/lib/data";
import { checkUpload } from "@/lib/gemini";
import { db } from "@/lib/supabase/server";

export const maxDuration = 30;

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { folderId, url, name, description } = await request.json();
  const folder = await getFolder(folderId);
  if (!folder || !(await spaceRole(user, folder.space_id))) return NextResponse.json({ error: "Folder not found." }, { status: 404 });

  let parsed;
  try {
    parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
  } catch {
    return NextResponse.json({ error: "That doesn't look like a valid link." }, { status: 400 });
  }
  const title = String(name || parsed.hostname).slice(0, 150);
  const path = (await folderPath(folder)).map((f) => f.name).join(" / ");
  const result = await checkUpload({ name: title, description, mimeType: "text/uri-list", folderPath: path, url: parsed.href });

  await db().from("files").insert({
    folder_id: folder.id,
    space_id: folder.space_id,
    uploader_id: user.id,
    name: title,
    description: String(description || "").slice(0, 300) || null,
    kind: "link",
    url: parsed.href,
    status: result.status,
    ai_verdict: result.verdict,
    extracted_text: result.excerpt || null,
  });
  revalidatePath(`/c/${folder.space_id}/f/${folder.id}`);
  return NextResponse.json({ status: result.status, reason: result.verdict?.reason || "" });
}
