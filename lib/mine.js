import "server-only";
import { createFolder, rootFolderId } from "@/lib/drive";
import { db } from "@/lib/supabase/server";

/*
 * "My files": private folders and files. Every query here is limited to the owner, and nothing
 * else in the app (search, tutor, admin, leaderboard) reads these tables.
 */
export const MY_FILE_MB = 50;
export const MY_TOTAL_MB = Number(process.env.MY_FILES_MB) || 500;

export async function myFolders(userId) {
  const { data, error } = await db().from("my_folders").select("id, name, parent_id").eq("user_id", userId);
  if (error) throw new Error(`StudyKaro setup: run supabase/migrations/006_my_files.sql — ${error.message}`);
  return data;
}

export async function myFile(userId, id) {
  const { data } = await db().from("my_files").select("*").eq("user_id", userId).eq("id", id).eq("status", "ready").maybeSingle();
  return data;
}

export async function usedBytes(userId) {
  // Uploads that never finished stop counting after an hour.
  const recent = new Date(Date.now() - 3600e3).toISOString();
  const { data } = await db().from("my_files").select("size_bytes, status, created_at").eq("user_id", userId).limit(5000);
  return (data || []).filter((f) => f.status === "ready" || new Date(f.created_at) > new Date(recent)).reduce((n, f) => n + Number(f.size_bytes), 0);
}

// One private Drive folder holds everyone's own files. Unlike class files they are never shared by link.
export async function myDriveFolder() {
  const saved = () => db().from("app_settings").select("value").eq("key", "drive_my_files_folder").maybeSingle();
  const { data } = await saved();
  if (data?.value) return data.value;
  const id = await createFolder("My files (private)", await rootFolderId());
  await db().from("app_settings").upsert({ key: "drive_my_files_folder", value: id }, { onConflict: "key", ignoreDuplicates: true });
  return (await saved()).data.value;
}

// Types a browser can safely show on our own site. Everything else is download-only.
const SHOW = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime", "text/plain"]);
export const canShow = (mime) => SHOW.has(mime);
