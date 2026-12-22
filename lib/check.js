import "server-only";
import { revalidatePath } from "next/cache";
import { folderPath, getFolder } from "@/lib/data";
import { downloadBytes } from "@/lib/drive";
import { checkUpload } from "@/lib/gemini";
import { UNSORTED, folderChoices } from "@/lib/folders";
import { db } from "@/lib/supabase/server";

/*
 * Runs the AI check on a file that's already in Drive and saves the result.
 * Files sitting in a grade's Unsorted folder also get a folder pick: confident picks are
 * filed straight away; otherwise the response carries the best guess for the uploader to confirm.
 */
export async function checkAndFile(file, { driveFileId, mimeType, size }) {
  const folder = await getFolder(file.folder_id);
  const path = (await folderPath(folder)).map((f) => f.name).join(" / ");
  const bytes = Number(size) <= 15 * 1024 * 1024 ? await downloadBytes(driveFileId) : null;
  const sorting = folder.name === UNSORTED && !folder.parent_id;
  const choices = sorting ? await folderChoices(file.space_id) : null;
  const result = await checkUpload({ name: file.name, description: file.description, mimeType, folderPath: sorting ? "(not sorted yet)" : path, bytes, folderChoices: choices });

  const sure = sorting && result.folder && result.folder.confidence >= 0.75 && result.status !== "rejected";
  await db()
    .from("files")
    .update({ drive_file_id: driveFileId, status: result.status, ai_verdict: result.verdict, extracted_text: result.excerpt || null, ...(sure ? { folder_id: result.folder.id } : {}) })
    .eq("id", file.id);
  revalidatePath(`/c/${file.space_id}`, "layout");
  revalidatePath("/admin", "layout");
  return {
    status: result.status,
    reason: result.verdict?.reason || "",
    aiDown: !result.verdict?.is_school_material && result.verdict?.confidence === undefined,
    ...(sorting ? { filed: Boolean(sure), suggestion: result.folder ? { id: result.folder.id, path: result.folder.path } : null } : {}),
  };
}
