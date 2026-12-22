import "server-only";
import { db } from "@/lib/supabase/server";

export async function getFolder(id) {
  const { data } = await db().from("folders").select("*").eq("id", id).maybeSingle();
  return data;
}

// Folder → its ancestors, root first (for breadcrumbs and AI context).
export async function folderPath(folder) {
  const path = [folder];
  let current = folder;
  for (let i = 0; i < 12 && current.parent_id; i++) {
    current = await getFolder(current.parent_id);
    if (!current) break;
    path.unshift(current);
  }
  return path;
}

export function kindFromMime(mime = "", name = "") {
  if (mime === "application/pdf" || name.toLowerCase().endsWith(".pdf")) return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (/word|document|presentation|powerpoint|spreadsheet|excel|text\//.test(mime)) return "doc";
  return "other";
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

export function timeAgo(date) {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  const steps = [
    [60, "s"],
    [60, "m"],
    [24, "h"],
    [7, "d"],
    [4.35, "w"],
    [12, "mo"],
  ];
  let value = seconds;
  for (const [size, label] of steps) {
    if (value < size) return `${Math.floor(value)}${label} ago`;
    value /= size;
  }
  return `${Math.floor(value)}y ago`;
}
