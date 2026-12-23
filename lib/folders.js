import "server-only";
import { db } from "@/lib/supabase/server";

export const UNSORTED = "Unsorted";

// Every folder in a grade as "Subject / Term / Chapter", in a stable order.
export async function folderChoices(spaceId) {
  const { data } = await db().from("folders").select("id, name, parent_id, kind, position").eq("space_id", spaceId);
  const all = data || [];
  const byId = new Map(all.map((f) => [f.id, f]));
  const pathOf = (f) => {
    const names = [f.name];
    let cur = f;
    for (let i = 0; i < 12 && cur.parent_id && byId.has(cur.parent_id); i++) {
      cur = byId.get(cur.parent_id);
      names.unshift(cur.name);
    }
    return names;
  };
  // Materials live in chapters, so only chapters are offered.
  return all
    .filter((f) => f.kind === "chapter")
    .map((f) => ({ id: f.id, names: pathOf(f) }))
    .filter((f) => f.names[0] !== UNSORTED)
    .map((f) => ({ id: f.id, path: f.names.join(" / "), depth: f.names.length }))
    .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
}

// The grade's "Unsorted" folder, created on first use.
export async function unsortedFolder(spaceId, userId) {
  const oldest = () => db().from("folders").select("*").eq("space_id", spaceId).is("parent_id", null).eq("name", UNSORTED).order("created_at").order("id").limit(1).maybeSingle();
  const { data: found } = await oldest();
  if (found) return found;
  const { data: mine } = await db().from("folders").insert({ space_id: spaceId, name: UNSORTED, kind: "inbox", created_by: userId }).select().single();
  // If another upload made one at the same moment, everyone uses the oldest and the spare (still empty) is removed.
  const { data: keep } = await oldest();
  if (keep && mine && keep.id !== mine.id) await db().from("folders").delete().eq("id", mine.id);
  return keep || mine;
}

const chapterNumber = (name) => {
  const m = /^(?:chapter|ch\.?|unit|lesson)\s*(\d+)\b/i.exec(name.trim());
  return m ? Number(m[1]) : null;
};

/*
 * Merges a syllabus plan into the grade's folders. It only ever adds or tidies names —
 * nothing is deleted or moved. Existing folders are matched by name (ignoring case),
 * and a bare "Chapter 3" is upgraded to "Chapter 3 – Title" instead of duplicated.
 */
export async function applyFolderPlan(spaceId, userId, subjects) {
  const { data } = await db().from("folders").select("id, name, parent_id, kind, position").eq("space_id", spaceId);
  const all = data || [];
  const counts = { created: 0, renamed: 0 };

  const childrenOf = (parentId) => all.filter((f) => (f.parent_id || null) === (parentId || null));

  async function ensure(parentId, name, kind) {
    const siblings = childrenOf(parentId);
    const exact = siblings.find((f) => f.name.toLowerCase() === name.toLowerCase());
    if (exact) return exact;
    const n = chapterNumber(name);
    if (n !== null) {
      const bare = siblings.find((f) => chapterNumber(f.name) === n && /^(?:chapter|ch\.?|unit|lesson)\s*\d+\s*$/i.test(f.name.trim()));
      if (bare) {
        await db().from("folders").update({ name }).eq("id", bare.id);
        bare.name = name;
        counts.renamed++;
        return bare;
      }
    }
    const position = siblings.reduce((m, f) => Math.max(m, f.position ?? 0), 0) + 1;
    const { data: made, error } = await db().from("folders").insert({ space_id: spaceId, parent_id: parentId || null, name, kind, position, created_by: userId }).select("id, name, parent_id, kind, position").single();
    if (error) throw error;
    all.push(made);
    counts.created++;
    return made;
  }

  for (const subject of subjects) {
    if (!subject.name) continue;
    const subjectFolder = await ensure(null, subject.name, "subject");
    for (const term of subject.terms || []) {
      const holder = term.name ? await ensure(subjectFolder.id, term.name, "section") : subjectFolder;
      if (holder.kind === "chapter") {
        // an old empty "term" folder that became a chapter turns back into a section
        await db().from("folders").update({ kind: "section" }).eq("id", holder.id);
        holder.kind = "section";
      }
      for (const chapter of term.chapters || []) if (chapter) await ensure(holder.id, chapter, "chapter");
    }
  }
  return counts;
}
