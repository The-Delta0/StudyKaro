import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { deleteDriveFile, fileMeta, shareByLink } from "@/lib/drive";
import { checkAndFile } from "@/lib/check";
import { db } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const { fileId, driveFileId, autoType } = await request.json();
  const { data: file } = await db().from("files").select("*, spaces(drive_folder_id)").eq("id", fileId).maybeSingle();
  if (!file || file.uploader_id !== user.id || file.status !== "uploading") return NextResponse.json({ error: "Upload not found." }, { status: 404 });

  // Make sure the Drive file really is the one this upload created.
  const meta = await fileMeta(driveFileId);
  if (!meta.parents?.includes(file.spaces.drive_folder_id) || Number(meta.size) !== Number(file.size_bytes)) {
    await deleteDriveFile(driveFileId);
    await db().from("files").delete().eq("id", file.id);
    return NextResponse.json({ error: "Upload could not be verified." }, { status: 400 });
  }

  await shareByLink(driveFileId);
  return NextResponse.json(await checkAndFile(file, { driveFileId, mimeType: meta.mimeType, size: meta.size, trusted: user.isTeacher, autoType: Boolean(autoType) }));
}
