import "server-only";
import { revalidatePath } from "next/cache";
import { folderPath, getFolder } from "@/lib/data";
import { downloadBytes } from "@/lib/drive";
import { checkUpload } from "@/lib/gemini";
import { UNSORTED, folderChoices } from "@/lib/folders";
import { db } from "@/lib/supabase/server";
import { isType } from "@/lib/materials";

/*
 * Runs the AI check on a file that's already in Drive and saves the result.
 * Files sitting in a grade's Unsorted folder also get a folder pick: confident picks are
 * filed straight away; otherwise the response carries the best guess for the uploader to confirm.
 */
export async function checkAndFile(file, { driveFileId, mimeType, size, trusted = false, autoType = false }) {
  const folder = await getFolder(file.folder_id);
  const path = (await folderPath(folder)).map((f) => f.name).join(" / ");
  const bytes = Number(size) <= 15 * 1024 * 1024 ? await downloadBytes(driveFileId) : null;
  const sorting = folder.name === UNSORTED && !folder.parent_id;
  const choices = sorting ? await folderChoices(file.space_id) : null;
  const result = await checkUpload({ name: file.name, description: file.description, mimeType, folderPath: sorting ? "(not sorted yet)" : path, bytes, folderChoices: choices });

  // Teachers and admins are trusted: their uploads go live straight away; the AI still reads them for search and the tutor.
  if (trusted) result.status = "approved";
  const sure = sorting && result.folder && result.folder.confidence >= 0.75 && result.status !== "rejected";
  const guessed = result.verdict?.material_type;
  const kindType = file.kind === "video" ? "video" : file.kind === "slides" ? "slides" : null;
  const materialType = autoType ? kindType || (isType(guessed) ? guessed : file.kind === "pdf" ? "pdf" : "notes") : file.material_type;
  await db()
    .from("files")
    .update({ drive_file_id: driveFileId, status: result.status, ai_verdict: result.verdict, extracted_text: result.excerpt || null, material_type: materialType, ...(sure ? { folder_id: result.folder.id } : {}) })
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
