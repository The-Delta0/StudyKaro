import "server-only";
import { db } from "@/lib/supabase/server";

/*
 * Google Drive storage. Uploads are saved into your own Drive (the account that created the
 * refresh token), using the "drive.file" permission: the app can only see files it created.
 * Browsers upload straight to Google, so big files never pass through Vercel.
 */

const API = "https://www.googleapis.com/drive/v3";
let cached = { token: null, expires: 0 };

async function accessToken() {
  if (cached.token && Date.now() < cached.expires - 60_000) return cached.token;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google Drive sign-in failed: ${json.error_description || json.error}`);
  cached = { token: json.access_token, expires: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

async function drive(path, init = {}) {
  const token = await accessToken();
  const res = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 204) {
    const text = await res.text();
    throw new Error(`Google Drive error ${res.status}: ${text.slice(0, 300)}`);
  }
  return res;
}

export async function createFolder(name, parentId) {
  const res = await drive("/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", ...(parentId ? { parents: [parentId] } : {}) }),
  });
  return (await res.json()).id;
}

// The "StudyKaro uploads" folder in your Drive, created on first use.
export async function rootFolderId() {
  const { data } = await db().from("app_settings").select("value").eq("key", "drive_root_folder").maybeSingle();
  if (data) return data.value;
  const id = await createFolder("StudyKaro uploads");
  await db().from("app_settings").upsert({ key: "drive_root_folder", value: id });
  return id;
}

export async function spaceFolderId(space) {
  if (space.drive_folder_id) return space.drive_folder_id;
  const id = await createFolder(space.name, await rootFolderId());
  // Two uploads can start at the same moment: only the first Drive folder is kept.
  const { data: won } = await db().from("spaces").update({ drive_folder_id: id }).eq("id", space.id).is("drive_folder_id", null).select("id");
  if (won?.length) return id;
  await deleteDriveFile(id).catch(() => {});
  const { data } = await db().from("spaces").select("drive_folder_id").eq("id", space.id).single();
  return data.drive_folder_id;
}

// Opens a resumable upload; the browser then PUTs the file bytes to the returned URL.
export async function startUpload({ name, mimeType, size, parentId, origin, tag }) {
  const token = await accessToken();
  const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,mimeType", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType || "application/octet-stream",
      "X-Upload-Content-Length": String(size),
      Origin: origin,
    },
    body: JSON.stringify({ name, parents: [parentId], ...(tag ? { appProperties: { studykaro: tag } } : {}) }),
  });
  if (!res.ok) throw new Error(`Could not start upload: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.headers.get("location");
}

export async function fileMeta(id) {
  const res = await drive(`/files/${id}?fields=id,name,size,mimeType,parents,trashed,appProperties`);
  return res.json();
}

// Lets the in-app viewer show the file to anyone holding its (unguessable) link.
export async function shareByLink(id) {
  await drive(`/files/${id}/permissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "reader", type: "anyone" }),
  });
}

export async function downloadBytes(id) {
  const res = await drive(`/files/${id}?alt=media`);
  return Buffer.from(await res.arrayBuffer());
}

// The raw response, so big files stream through instead of being held in memory.
export const openFile = (id, range) => drive(`/files/${id}?alt=media`, range ? { headers: { Range: range } } : {});

export async function deleteDriveFile(id) {
  try {
    await drive(`/files/${id}`, { method: "DELETE" });
  } catch (error) {
    if (!String(error.message).includes("404")) throw error;
  }
}

export const previewUrl = (id) => `https://drive.google.com/file/d/${id}/preview`;
export const imageUrl = (id, width = 1600) => `https://drive.google.com/thumbnail?id=${id}&sz=w${width}`;
export const downloadUrl = (id) => `https://drive.google.com/uc?export=download&id=${id}`;
