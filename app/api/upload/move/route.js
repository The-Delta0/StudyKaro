import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { canModerate, getUser, spaceRole } from "@/lib/auth";
import { getFolder } from "@/lib/data";
import { db } from "@/lib/supabase/server";

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { fileId, folderId } = await request.json();
  const { data: file } = await db().from("files").select("id, space_id, folder_id, uploader_id").eq("id", fileId).maybeSingle();
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const role = await spaceRole(user, file.space_id);
  if (!role || (file.uploader_id !== user.id && !user.isTeacher)) return NextResponse.json({ error: "You can only move your own uploads." }, { status: 403 });
  const folder = await getFolder(folderId);
  if (!folder || folder.space_id !== file.space_id) return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  await db().from("files").update({ folder_id: folder.id }).eq("id", file.id);
  revalidatePath(`/c/${file.space_id}`, "layout");
  return NextResponse.json({ ok: true });
}
