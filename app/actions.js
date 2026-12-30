"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canModerate, requireAdmin, requireSpace, requireTeacher, requireUser, spaceRole } from "@/lib/auth";
import { deleteDriveFile, spaceFolderId } from "@/lib/drive";
import { GRADES, getFolder } from "@/lib/data";
import { isType } from "@/lib/materials";
import { markStudyDay } from "@/lib/progress";
import { newCode, teacherInvite } from "@/lib/invites";
import { db } from "@/lib/supabase/server";

const clean = (value, max = 120) => String(value || "").trim().replace(/\s+/g, " ").slice(0, max);

async function fileWithAccess(user, fileId) {
  const { data: file } = await db().from("files").select("*").eq("id", fileId).maybeSingle();
  if (!file) throw new Error("File not found");
  const role = await requireSpace(user, file.space_id);
  return { file, role };
}

/* ---------- Classes & joining ---------- */

export async function joinSpace(code) {
  const user = await requireUser(`/join/${code}`);
  const { data: space } = await db().from("spaces").select("*").eq("invite_code", code).maybeSingle();
  if (!space || !space.invite_active) throw new Error("This invite link is no longer active.");
  await db().from("memberships").upsert({ space_id: space.id, user_id: user.id }, { onConflict: "space_id,user_id", ignoreDuplicates: true });
  // A class link also sets a student's class, so their dashboard opens on it.
  if (space.grade != null && !user.isTeacher) await db().from("profiles").update({ grade: space.grade }).eq("id", user.id);
  revalidatePath("/");
  redirect(`/c/${space.id}`);
}

/* ---------- Teacher invite link ---------- */

export async function joinAsTeacher(code) {
  const user = await requireUser(`/teach/join/${code}`);
  const { code: real, active } = await teacherInvite();
  if (!real || !active || code !== real) return { error: "This teacher link doesn't work any more. Ask the admin for the new one." };
  if (!user.isTeacher) await db().from("profiles").update({ role: "teacher", teacher_request: null, teacher_requested_at: null }).eq("id", user.id);
  revalidatePath("/");
  redirect("/teach?welcome=1");
}

export async function adminTeacherInvite(formData) {
  await requireAdmin();
  const action = formData.get("action");
  if (action === "new-code") {
    await db().from("app_settings").upsert({ key: "teacher_invite", value: newCode(), updated_at: new Date().toISOString() });
  }
  if (action === "toggle") {
    const { active } = await teacherInvite();
    await db().from("app_settings").upsert({ key: "teacher_invite_active", value: active ? "false" : "true", updated_at: new Date().toISOString() });
  }
  revalidatePath("/admin/invites");
}

export async function setMyGrade(formData) {
  const user = await requireUser("/");
  const grade = Number(formData.get("grade"));
  if (!GRADES.includes(grade)) return;
  const { error } = await db().from("profiles").update({ grade }).eq("id", user.id);
  if (error) throw new Error(`Couldn't save your grade — ${error.message}`);
  revalidatePath("/");
  const { data: space } = await db().from("spaces").select("id").eq("grade", grade).maybeSingle();
  redirect(space ? `/c/${space.id}` : "/");
}

/* ---------- Folders ---------- */

export async function createFolder(formData) {
  const user = await requireTeacher();
  const spaceId = formData.get("spaceId");
  const parentId = formData.get("parentId") || null;
  const name = clean(formData.get("name"), 80);
  if (!name) return;
  await requireSpace(user, spaceId);
  let kind = "subject";
  if (parentId) {
    const parent = await getFolder(parentId);
    if (!parent || parent.space_id !== spaceId) throw new Error("Folder not found");
    kind = formData.get("kind") === "section" ? "section" : "chapter";
  }
  const { data: siblings } = await db().from("folders").select("name, position").eq("space_id", spaceId).filter("parent_id", parentId ? "eq" : "is", parentId || null);
  if ((siblings || []).some((f) => f.name.trim().toLowerCase() === name.toLowerCase())) return { error: `“${name}” is already here.` };
  const position = (siblings || []).reduce((m, f) => Math.max(m, f.position ?? 0), 0) + 1;
  await db().from("folders").insert({ space_id: spaceId, parent_id: parentId, name, kind, position, created_by: user.id });
  revalidatePath(parentId ? `/c/${spaceId}/f/${parentId}` : `/c/${spaceId}`);
}

export async function renameFolder(formData) {
  const user = await requireUser();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) return;
  await requireSpace(user, folder.space_id);
  if (!user.isTeacher) throw new Error("Only teachers can rename chapters and subjects.");
  const name = clean(formData.get("name"), 80);
  if (name) await db().from("folders").update({ name }).eq("id", folder.id);
  revalidatePath(`/c/${folder.space_id}`, "layout");
}

export async function deleteFolder(formData) {
  const user = await requireUser();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) return;
  await requireSpace(user, folder.space_id);
  if (!user.isTeacher) throw new Error("Only teachers can delete chapters and subjects.");
  const ids = [folder.id];
  for (let i = 0; i < ids.length; i++) {
    const { data } = await db().from("folders").select("id").eq("parent_id", ids[i]);
    (data || []).forEach((f) => ids.push(f.id));
  }
  const { data: files } = await db().from("files").select("drive_file_id").in("folder_id", ids);
  await Promise.all((files || []).filter((f) => f.drive_file_id).map((f) => deleteDriveFile(f.drive_file_id)));
  await db().from("folders").delete().eq("id", folder.id);
  redirect(folder.parent_id ? `/c/${folder.space_id}/f/${folder.parent_id}` : `/c/${folder.space_id}`);
}

export async function toggleFavourite(folderId) {
  const user = await requireUser();
  const folder = await getFolder(folderId);
  if (!folder) return;
  await requireSpace(user, folder.space_id);
  const { data } = await db().from("favourites").select("folder_id").eq("user_id", user.id).eq("folder_id", folderId).maybeSingle();
  if (data) await db().from("favourites").delete().eq("user_id", user.id).eq("folder_id", folderId);
  else await db().from("favourites").insert({ user_id: user.id, folder_id: folderId });
  revalidatePath("/", "layout");
}

/* ---------- Files ---------- */

export async function toggleVote(fileId) {
  const user = await requireUser();
  await fileWithAccess(user, fileId);
  const { data } = await db().from("votes").select("file_id").eq("file_id", fileId).eq("user_id", user.id).maybeSingle();
  if (data) await db().from("votes").delete().eq("file_id", fileId).eq("user_id", user.id);
  else await db().from("votes").insert({ file_id: fileId, user_id: user.id });
  revalidatePath(`/file/${fileId}`);
}

export async function deleteFile(formData) {
  const user = await requireUser();
  const { file, role } = await fileWithAccess(user, formData.get("fileId"));
  if (!user.isTeacher && !canModerate(role) && file.uploader_id !== user.id) throw new Error("Only teachers can delete materials.");
  if (file.drive_file_id) await deleteDriveFile(file.drive_file_id);
  await db().from("files").delete().eq("id", file.id);
  revalidatePath("/", "layout");
  // The button sends the browser back to the folder itself.
  return { href: `/c/${file.space_id}/f/${file.folder_id}` };
}

export async function addComment(formData) {
  const user = await requireUser();
  const { file } = await fileWithAccess(user, formData.get("fileId"));
  const body = clean(formData.get("body"), 1000);
  if (!body) return;
  await db().from("comments").insert({ file_id: file.id, user_id: user.id, body });
  revalidatePath(`/file/${file.id}`);
}

export async function deleteComment(formData) {
  const user = await requireUser();
  const { data: comment } = await db().from("comments").select("*, files(space_id)").eq("id", formData.get("commentId")).maybeSingle();
  if (!comment) return;
  const role = await spaceRole(user, comment.files.space_id);
  if (comment.user_id !== user.id && !canModerate(role) && !user.isTeacher) throw new Error("Not allowed");
  await db().from("comments").delete().eq("id", comment.id);
  revalidatePath(`/file/${comment.file_id}`);
}

/* ---------- Requests ---------- */

export async function addRequest(formData) {
  const user = await requireUser();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) return;
  await requireSpace(user, folder.space_id);
  const body = clean(formData.get("body"), 500);
  if (!body) return;
  await db().from("requests").insert({ folder_id: folder.id, user_id: user.id, body });
  revalidatePath(`/c/${folder.space_id}/f/${folder.id}`);
}

export async function replyToRequest(formData) {
  const user = await requireUser();
  const { data: request } = await db().from("requests").select("*, folders(space_id)").eq("id", formData.get("requestId")).maybeSingle();
  if (!request) return;
  await requireSpace(user, request.folders.space_id);
  const body = clean(formData.get("body"), 500);
  if (!body) return;
  await db().from("request_replies").insert({ request_id: request.id, user_id: user.id, body });
  revalidatePath(`/c/${request.folders.space_id}/f/${request.folder_id}`);
}

export async function resolveRequest(formData) {
  const user = await requireUser();
  const { data: request } = await db().from("requests").select("*, folders(space_id)").eq("id", formData.get("requestId")).maybeSingle();
  if (!request) return;
  const role = await requireSpace(user, request.folders.space_id);
  if (request.user_id !== user.id && !canModerate(role) && !user.isTeacher) throw new Error("Not allowed");
  await db().from("requests").update({ resolved: !request.resolved }).eq("id", request.id);
  revalidatePath(`/c/${request.folders.space_id}/f/${request.folder_id}`);
}

/* ---------- Admin ---------- */

export async function adminCreateSpace(formData) {
  const admin = await requireAdmin();
  const name = clean(formData.get("name"), 60);
  if (!name) return;
  const { data: space } = await db().from("spaces").insert({ name, created_by: admin.id }).select().single();
  await db().from("memberships").upsert({ space_id: space.id, user_id: admin.id, role: "moderator" });
  try {
    await spaceFolderId(space);
  } catch {
    // Drive folder is created lazily on the first upload if Drive isn't set up yet.
  }
  revalidatePath("/admin/classes");
  revalidatePath("/admin/invites");
}

export async function adminUpdateSpace(formData) {
  await requireAdmin();
  const id = formData.get("spaceId");
  const action = formData.get("action");
  if (action === "toggle-invite") {
    const { data } = await db().from("spaces").select("invite_active").eq("id", id).single();
    await db().from("spaces").update({ invite_active: !data.invite_active }).eq("id", id);
  }
  if (action === "new-code") {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, "0")).join("");
    await db().from("spaces").update({ invite_code: code }).eq("id", id);
  }
  if (action === "rename") {
    const name = clean(formData.get("name"), 60);
    if (name) await db().from("spaces").update({ name }).eq("id", id);
  }
  revalidatePath("/admin/classes");
  revalidatePath("/admin/invites");
}

// Deletes a class/grade with all its folders, files and memberships, and its Google Drive folder.
// The admin has to type the class name to confirm.
export async function adminDeleteSpace(formData) {
  await requireAdmin();
  const id = formData.get("spaceId");
  const { data: space } = await db().from("spaces").select("*").eq("id", id).maybeSingle();
  if (!space) return;
  if (clean(formData.get("confirm"), 60).toLowerCase() !== space.name.trim().toLowerCase()) throw new Error("Type the class name exactly to delete it.");
  if (space.drive_folder_id) await deleteDriveFile(space.drive_folder_id);
  const { error } = await db().from("spaces").delete().eq("id", id);
  if (error) throw new Error(`Couldn't delete — ${error.message}`);
  revalidatePath("/", "layout");
}

// Create "<Subject> → <Term> → Chapter 1…N" for every subject in one go.
export async function adminApplyTemplate(formData) {
  const admin = await requireAdmin();
  const spaceId = formData.get("spaceId");
  const term = clean(formData.get("term"), 40);
  const chapters = Math.min(40, Math.max(0, Number(formData.get("chapters")) || 0));
  const subjects = String(formData.get("subjects") || "")
    .split(/[,\n]/)
    .map((s) => clean(s, 60))
    .filter(Boolean);
  if (!spaceId || !term || subjects.length === 0) return;

  const { data: existingRoots } = await db().from("folders").select("id, name").eq("space_id", spaceId).is("parent_id", null);
  for (const subject of subjects) {
    let subjectFolder = (existingRoots || []).find((f) => f.name.toLowerCase() === subject.toLowerCase());
    if (!subjectFolder) {
      const { data } = await db().from("folders").insert({ space_id: spaceId, name: subject, kind: "subject", created_by: admin.id }).select().single();
      subjectFolder = data;
    }
    const { data: termFolder } = await db()
      .from("folders")
      .insert({ space_id: spaceId, parent_id: subjectFolder.id, name: term, kind: "section", created_by: admin.id })
      .select()
      .single();
    if (chapters > 0) {
      const rows = Array.from({ length: chapters }, (_, i) => ({ space_id: spaceId, parent_id: termFolder.id, name: `Chapter ${i + 1}`, kind: "chapter", position: i + 1, created_by: admin.id }));
      await db().from("folders").insert(rows);
    }
  }
  revalidatePath("/admin/classes");
  revalidatePath(`/c/${spaceId}`);
}

export async function adminReview(formData) {
  await requireAdmin();
  const fileId = formData.get("fileId");
  const action = formData.get("action");
  if (action === "approve") await db().from("files").update({ status: "approved" }).eq("id", fileId);
  if (action === "reject") await db().from("files").update({ status: "rejected" }).eq("id", fileId);
  if (action === "delete") {
    const { data: file } = await db().from("files").select("drive_file_id").eq("id", fileId).maybeSingle();
    if (file && file.drive_file_id) await deleteDriveFile(file.drive_file_id);
    await db().from("files").delete().eq("id", fileId);
  }
  revalidatePath("/admin", "layout");
}

export async function adminUpdateUser(formData) {
  const admin = await requireAdmin();
  const userId = formData.get("userId");
  const action = formData.get("action");
  if (userId === admin.id && action === "ban") throw new Error("You can't ban yourself.");
  if (action === "ban" || action === "unban") await db().from("profiles").update({ banned: action === "ban" }).eq("id", userId);
  if (action === "role") {
    const role = formData.get("role") === "moderator" ? "moderator" : "member";
    await db().from("memberships").update({ role }).eq("user_id", userId).eq("space_id", formData.get("spaceId"));
  }
  if (action === "remove") await db().from("memberships").delete().eq("user_id", userId).eq("space_id", formData.get("spaceId"));
  if (action === "make-teacher" || action === "make-student") {
    await db().from("profiles").update({ role: action === "make-teacher" ? "teacher" : "student", teacher_request: null, teacher_requested_at: null }).eq("id", userId).neq("role", "admin");
  }
  if (action === "decline-teacher") await db().from("profiles").update({ teacher_request: null, teacher_requested_at: null }).eq("id", userId);
  revalidatePath("/admin", "layout");
}

/* ---------- Chapters: order, material type ---------- */

export async function moveFolder(formData) {
  const user = await requireTeacher();
  const folder = await getFolder(formData.get("folderId"));
  if (!folder) return;
  await requireSpace(user, folder.space_id);
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const { data: siblings } = await db().from("folders").select("id, name, position").eq("space_id", folder.space_id).filter("parent_id", folder.parent_id ? "eq" : "is", folder.parent_id || null);
  const list = (siblings || []).sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const i = list.findIndex((f) => f.id === folder.id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await Promise.all(list.map((f, k) => db().from("folders").update({ position: k + 1 }).eq("id", f.id)));
  revalidatePath(`/c/${folder.space_id}`, "layout");
}

export async function setMaterialType(formData) {
  const user = await requireTeacher();
  const { file } = await fileWithAccess(user, formData.get("fileId"));
  const type = formData.get("type");
  if (!isType(type)) return;
  await db().from("files").update({ material_type: type }).eq("id", file.id);
  revalidatePath(`/c/${file.space_id}`, "layout");
  revalidatePath(`/file/${file.id}`);
}

/* ---------- Learning: done, bookmarks ---------- */

export async function toggleComplete(fileId) {
  const user = await requireUser();
  await fileWithAccess(user, fileId);
  const { data } = await db().from("completions").select("file_id").eq("user_id", user.id).eq("file_id", fileId).maybeSingle();
  if (data) await db().from("completions").delete().eq("user_id", user.id).eq("file_id", fileId);
  else {
    await db().from("completions").insert({ user_id: user.id, file_id: fileId });
    await markStudyDay(user.id);
  }
  revalidatePath("/", "layout");
  return !data;
}

export async function toggleBookmark(fileId) {
  const user = await requireUser();
  await fileWithAccess(user, fileId);
  const { data } = await db().from("bookmarks").select("file_id").eq("user_id", user.id).eq("file_id", fileId).maybeSingle();
  if (data) await db().from("bookmarks").delete().eq("user_id", user.id).eq("file_id", fileId);
  else await db().from("bookmarks").insert({ user_id: user.id, file_id: fileId });
  revalidatePath("/", "layout");
  return !data;
}

export async function setLeaderboard(formData) {
  const user = await requireUser();
  await db().from("profiles").update({ on_leaderboard: formData.get("show") === "1" }).eq("id", user.id);
  revalidatePath("/", "layout");
}

/* ---------- Teacher access ---------- */

export async function requestTeacher(formData) {
  const user = await requireUser("/teach");
  if (user.isTeacher) redirect("/");
  const note = clean(formData.get("note"), 400);
  if (!note) return;
  await db().from("profiles").update({ teacher_request: note, teacher_requested_at: new Date().toISOString() }).eq("id", user.id);
  revalidatePath("/teach");
}
