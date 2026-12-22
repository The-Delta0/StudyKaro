import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { folderPath, getFolder } from "@/lib/data";
import { deleteDriveFile, downloadBytes, fileMeta, shareByLink } from "@/lib/drive";
import { checkUpload } from "@/lib/gemini";
import { db } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function POST(request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const { fileId, driveFileId } = await request.json();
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
  const folder = await getFolder(file.folder_id);
  const path = (await folderPath(folder)).map((f) => f.name).join(" / ");
  const bytes = Number(meta.size) <= 15 * 1024 * 1024 ? await downloadBytes(driveFileId) : null;
  const result = await checkUpload({ name: file.name, description: file.description, mimeType: meta.mimeType, folderPath: path, bytes });

  await db()
    .from("files")
    .update({ drive_file_id: driveFileId, status: result.status, ai_verdict: result.verdict, extracted_text: result.excerpt || null })
    .eq("id", file.id);
  revalidatePath(`/c/${file.space_id}/f/${file.folder_id}`);
  return NextResponse.json({ status: result.status, reason: result.verdict?.reason || "" });
}
