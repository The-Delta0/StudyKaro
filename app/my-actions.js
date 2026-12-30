"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { deleteDriveFile } from "@/lib/drive";
import { embedFor } from "@/lib/materials";
import { myFile, myFolders } from "@/lib/mine";
import { MAX_DEPTH, branch, canMove, pathOf } from "@/lib/my-tree";
import { db } from "@/lib/supabase/server";

const clean = (value, max) => String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
const GONE = { error: "That isn't here any more. Refresh the page." };
const saveError = (error, name) => ({ error: error.code === "23505" ? `You already have a folder called “${name}” here.` : "Couldn't save that. Try again." });
const refresh = () => revalidatePath("/my", "layout");

export async function createMyFolder(formData) {
  const user = await requireUser("/my");
  const name = clean(formData.get("name"), 80);
  const parentId = formData.get("parentId") || null;
  if (!name) return { error: "Give the folder a name." };
  if (parentId) {
    const path = pathOf(await myFolders(user.id), parentId);
    if (!path.length) return GONE;
    if (path.length >= MAX_DEPTH) return { error: `Folders can go ${MAX_DEPTH} levels deep.` };
  }
  const { error } = await db().from("my_folders").insert({ user_id: user.id, parent_id: parentId, name });
  if (error) return saveError(error, name);
  refresh();
}

export async function editMyFolder({ id, name, to }) {
  const user = await requireUser("/my");
  const folders = await myFolders(user.id);
  if (!folders.some((f) => f.id === id)) return GONE;
  const parentId = to || null;
  if (parentId && !folders.some((f) => f.id === parentId)) return GONE;
  if (!canMove(folders, id, parentId)) return { error: "That folder can't go there." };
  const title = clean(name, 80);
  if (!title) return { error: "Give the folder a name." };
  const { error } = await db().from("my_folders").update({ name: title, parent_id: parentId }).eq("id", id).eq("user_id", user.id);
  if (error) return saveError(error, title);
  refresh();
}

export async function deleteMyFolder(id) {
  const user = await requireUser("/my");
  const folders = await myFolders(user.id);
  const folder = folders.find((f) => f.id === id);
  if (!folder) return GONE;
  const { data: files } = await db().from("my_files").select("drive_file_id").eq("user_id", user.id).in("folder_id", branch(folders, id)).not("drive_file_id", "is", null);
  try {
    for (const f of files || []) await deleteDriveFile(f.drive_file_id);
  } catch {
    return { error: "Couldn't delete everything. Try again in a minute." };
  }
  await db().from("my_folders").delete().eq("id", id).eq("user_id", user.id);
  refresh();
  redirect(folder.parent_id ? `/my/f/${folder.parent_id}` : "/my");
}

export async function addMyLink({ url, name, folderId }) {
  const user = await requireUser("/my");
  if (folderId && !(await myFolders(user.id)).some((f) => f.id === folderId)) return GONE;
  let link;
  try {
    link = new URL(url);
    if (!["http:", "https:"].includes(link.protocol)) throw new Error();
  } catch {
    return { error: "That doesn't look like a valid link." };
  }
  const embed = embedFor(link.href);
  const { error } = await db().from("my_files").insert({
    user_id: user.id,
    folder_id: folderId || null,
    name: clean(name, 150) || (embed ? `${embed.provider} video` : link.hostname.replace(/^www\./, "")),
    kind: embed ? "video" : "link",
    url: link.href,
    status: "ready",
  });
  if (error) return { error: "Couldn't save that link. Try again." };
  refresh();
}

export async function editMyFile({ id, name, to }) {
  const user = await requireUser("/my");
  if (!(await myFile(user.id, id))) return GONE;
  if (to && !(await myFolders(user.id)).some((f) => f.id === to)) return GONE;
  const title = clean(name, 150);
  if (!title) return { error: "Give it a name." };
  const { error } = await db().from("my_files").update({ name: title, folder_id: to || null }).eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Couldn't save that. Try again." };
  refresh();
}

export async function deleteMyFile(id) {
  const user = await requireUser("/my");
  const file = await myFile(user.id, id);
  if (!file) return GONE;
  try {
    if (file.drive_file_id) await deleteDriveFile(file.drive_file_id);
  } catch {
    return { error: "Couldn't delete it. Try again in a minute." };
  }
  await db().from("my_files").delete().eq("id", id).eq("user_id", user.id);
  refresh();
}
