import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { fileMeta } from "@/lib/drive";
import { db } from "@/lib/supabase/server";

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { fileId, driveFileId } = await request.json();
  const { data: file } = await db().from("my_files").select("*").eq("id", fileId).eq("user_id", user.id).eq("status", "uploading").maybeSingle();
  if (!file || !/^[\w-]+$/.test(driveFileId || "")) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  try {
    // The tag was set by our server when this upload began, so nobody can claim someone else's file.
    const meta = await fileMeta(driveFileId);
    if (meta.appProperties?.studykaro !== file.id || Number(meta.size) !== Number(file.size_bytes)) return NextResponse.json({ error: "Upload could not be verified." }, { status: 400 });
    const { error } = await db().from("my_files").update({ status: "ready", drive_file_id: driveFileId }).eq("id", file.id);
    if (error) throw error;
  } catch (error) {
    console.error("my files: complete", error);
    return NextResponse.json({ error: "Couldn't finish the upload. Try again." }, { status: 500 });
  }
  revalidatePath("/my", "layout");
  return NextResponse.json({ ok: true });
}
