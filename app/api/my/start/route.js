import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { kindFromMime } from "@/lib/data";
import { startUpload } from "@/lib/drive";
import { MY_FILE_MB, MY_TOTAL_MB, myDriveFolder, myFolders, usedBytes } from "@/lib/mine";
import { db } from "@/lib/supabase/server";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request) {
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return fail("Please sign in again.", 401);
  const { folderId, name, mimeType, size } = await request.json();
  if (!Number.isSafeInteger(size) || size <= 0) return fail("That file is empty.");
  if (size > MY_FILE_MB * 1024 * 1024) return fail(`Each file must be under ${MY_FILE_MB} MB.`);
  try {
    if (folderId && !(await myFolders(user.id)).some((f) => f.id === folderId)) return fail("That folder isn't here any more.", 404);
    if ((await usedBytes(user.id)) + size > MY_TOTAL_MB * 1024 * 1024) return fail(`You've used your ${MY_TOTAL_MB} MB. Delete something you don't need first.`);
    const id = crypto.randomUUID();
    const fileName = String(name || "Untitled").trim().slice(0, 150) || "Untitled";
    const type = String(mimeType || "application/octet-stream").slice(0, 120);
    const origin = request.headers.get("origin") || new URL(request.url).origin;
    const uploadUrl = await startUpload({ name: fileName, mimeType: type, size, parentId: await myDriveFolder(), origin, tag: id });
    const { error } = await db().from("my_files").insert({ id, user_id: user.id, folder_id: folderId || null, name: fileName, kind: kindFromMime(type, fileName), mime_type: type, size_bytes: size });
    if (error) throw error;
    return NextResponse.json({ uploadUrl, fileId: id });
  } catch (error) {
    console.error("my files: start", error);
    return fail("Couldn't start the upload. Try again in a minute.", 500);
  }
}
