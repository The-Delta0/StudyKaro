import { NextResponse } from "next/server";
import { canModerate, getUser, spaceRole } from "@/lib/auth";
import { checkAndFile } from "@/lib/check";
import { fileMeta } from "@/lib/drive";
import { db } from "@/lib/supabase/server";

export const maxDuration = 60;

// "Ask the AI again" — for files whose check failed because the AI was busy.
export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { fileId } = await request.json();
  const { data: file } = await db().from("files").select("*").eq("id", fileId).maybeSingle();
  if (!file || !file.drive_file_id || file.status !== "pending") return NextResponse.json({ error: "Nothing to re-check." }, { status: 404 });
  const role = await spaceRole(user, file.space_id);
  if (!role || (file.uploader_id !== user.id && !user.isTeacher)) return NextResponse.json({ error: "You can only re-check your own uploads." }, { status: 403 });
  const meta = await fileMeta(file.drive_file_id);
  return NextResponse.json(await checkAndFile(file, { driveFileId: file.drive_file_id, mimeType: meta.mimeType, size: meta.size, trusted: user.isTeacher }));
}
