// Folder helpers for "My files". No server code here, so they can be tested on their own.
export const MAX_DEPTH = 5;

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

export const childrenOf = (folders, id) => folders.filter((f) => (f.parent_id || null) === (id || null)).sort(byName);

// Top folder first, ending with this one.
export function pathOf(folders, id) {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path = [];
  for (let f = byId.get(id); f && path.length < 20; f = byId.get(f.parent_id)) path.unshift(f);
  return path;
}

// This folder and everything inside it.
export function branch(folders, id) {
  const ids = [id];
  for (let i = 0; i < ids.length; i++) folders.forEach((f) => f.parent_id === ids[i] && !ids.includes(f.id) && ids.push(f.id));
  return ids;
}

const height = (folders, id) => 1 + Math.max(0, ...folders.filter((f) => f.parent_id === id).map((f) => height(folders, f.id)));

export function canMove(folders, id, to) {
  if (to && branch(folders, id).includes(to)) return false;
  return pathOf(folders, to).length + height(folders, id) <= MAX_DEPTH;
}

export const choices = (folders) =>
  folders.map((f) => ({ id: f.id, path: pathOf(folders, f.id).map((p) => p.name).join(" / ") })).sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
