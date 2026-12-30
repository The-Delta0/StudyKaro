// Matching textbook chapters against the chapters already set up from the syllabus.
const STOP = new Set(["the", "a", "an", "of", "and", "to", "in", "chapter", "ch", "unit", "lesson"]);
const words = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9\u0900-\u0d7f ]+/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w));

// Returns the syllabus chapter name this textbook chapter matches, or null.
export function matchSyllabus(title, syllabus) {
  const t = new Set(words(title));
  if (!t.size) return null;
  let best = null;
  let bestScore = 0;
  for (const name of syllabus) {
    const n = new Set(words(name));
    if (!n.size) continue;
    const shared = [...t].filter((w) => n.has(w)).length;
    const score = shared / Math.max(t.size, n.size);
    if (score > bestScore) [best, bestScore] = [name, score];
  }
  return bestScore >= 0.6 ? best : null;
}
