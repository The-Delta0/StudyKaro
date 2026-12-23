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
  const lower = name.toLowerCase();
  if (mime === "application/pdf" || lower.endsWith(".pdf")) return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (/presentation|powerpoint/.test(mime) || /\.(pptx?|key|odp)$/.test(lower)) return "slides";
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

// Grade number → class name. KG 1 is -1, KG 2 is 0.
export const className = (grade) => (grade === -1 ? "KG 1" : grade === 0 ? "KG 2" : `Class ${grade}`);
export const GRADES = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const STAGES = [
  ["Kindergarten", [-1, 0]],
  ["Primary", [1, 2, 3, 4, 5]],
  ["Middle school", [6, 7, 8]],
  ["Secondary", [9, 10]],
  ["Senior secondary", [11, 12]],
];

// Natural order: position first, then "Chapter 2" before "Chapter 10".
export const byOrder = (a, b) =>
  (a.position ?? 1e9) - (b.position ?? 1e9) || String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: "base" });

// Local calendar day (the school is in Dubai).
export const today = (tz = "Asia/Dubai") => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

// Everything the AI needs to know about a chapter: class, subject, chapter name and its materials' text.
export async function chapterContext(folder) {
  const [path, { data: space }, { data: files }] = await Promise.all([
    folderPath(folder),
    db().from("spaces").select("name").eq("id", folder.space_id).single(),
    db().from("files").select("name, description, extracted_text, material_type").eq("folder_id", folder.id).eq("status", "approved").limit(60),
  ]);
  const material = (files || [])
    .map((f) => `## ${f.name} (${f.material_type})${f.description ? `\n${f.description}` : ""}${f.extracted_text ? `\n${f.extracted_text}` : ""}`)
    .join("\n\n")
    .slice(0, 30000);
  return { className: space?.name || "", subject: path[0]?.name || "", chapter: folder.name, material, path };
}
