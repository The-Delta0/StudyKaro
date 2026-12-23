import { NextResponse } from "next/server";
import { getUser, spaceRole } from "@/lib/auth";
import { getFolder, kindFromMime } from "@/lib/data";
import { spaceFolderId, startUpload } from "@/lib/drive";
import { db } from "@/lib/supabase/server";
import { unsortedFolder } from "@/lib/folders";
import { isType } from "@/lib/materials";

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  if (!user.isTeacher) return NextResponse.json({ error: "Only teachers can add materials. Ask an admin for teacher access." }, { status: 403 });
  const { folderId, spaceId, organize, name, mimeType, size, description, materialType } = await request.json();
  // "organize" uploads land in the grade's Unsorted folder first; the AI then files them.
  if (organize && !(await spaceRole(user, spaceId))) return NextResponse.json({ error: "Grade not found." }, { status: 404 });
  const folder = organize ? await unsortedFolder(spaceId, user.id) : await getFolder(folderId);
  if (!folder || !(await spaceRole(user, folder.space_id))) return NextResponse.json({ error: "Folder not found." }, { status: 404 });

  const maxBytes = (Number(process.env.MAX_UPLOAD_MB) || 100) * 1024 * 1024;
  if (!size || size > maxBytes) return NextResponse.json({ error: `Files must be under ${process.env.MAX_UPLOAD_MB || 100} MB.` }, { status: 400 });

  const fileName = String(name || "Untitled").slice(0, 150);
  const { data: space } = await db().from("spaces").select("*").eq("id", folder.space_id).single();
  try {
    const parentId = await spaceFolderId(space);
    const origin = request.headers.get("origin") || new URL(request.url).origin;
    const uploadUrl = await startUpload({ name: fileName, mimeType, size, parentId, origin });
    const { data: row, error } = await db()
      .from("files")
      .insert({
        folder_id: folder.id,
        space_id: folder.space_id,
        uploader_id: user.id,
        name: fileName,
        description: String(description || "").slice(0, 300) || null,
        kind: kindFromMime(mimeType, fileName),
        material_type: isType(materialType) ? materialType : "notes",
        mime_type: mimeType || "application/octet-stream",
        size_bytes: size,
        status: "uploading",
      })
      .select("id")
      .single();
    if (error) throw error;
    return NextResponse.json({ uploadUrl, fileId: row.id });
  } catch (error) {
    return NextResponse.json({ error: String(error.message || error) }, { status: 500 });
  }
}
