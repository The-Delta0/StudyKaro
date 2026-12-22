import "server-only";

/*
 * Everything StudyKaro asks Gemini:
 *  - checkUpload: is this school study material? (and, when sorting, which folder it belongs in)
 *  - readSyllabus: turn a syllabus PDF/photo/text into subjects → terms → chapters
 * Anything the AI can't read, or isn't sure about, goes to a human instead of being published.
 */

const INLINE_LIMIT = 15 * 1024 * 1024;
const READABLE = (mime) => mime === "application/pdf" || (mime || "").startsWith("image/") || mime === "text/plain";

// Google retires model names now and then: try the configured one, then known-good fallbacks.
// One overall time budget (Vercel stops the request at 60 s); each model gets what's left, up to 25 s.
async function callGemini({ parts, schema, budgetMs = 45000 }) {
  const deadline = Date.now() + budgetMs;
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("AI not configured");
  const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"].filter(Boolean))];
  let lastError;
  for (const model of models) {
    const left = deadline - Date.now();
    if (left < 4000) break;
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        signal: AbortSignal.timeout(Math.min(left, 25000)),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0 },
        }),
      });
    } catch {
      lastError = new Error(`${model} took too long`);
      continue; // slow or unreachable: try the next model
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok) return JSON.parse(body.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
    lastError = new Error(body.error?.message || `Gemini ${res.status}`);
    // Move on when the model is retired (400/404), busy (429/503) or having a bad moment (500); stop on key problems.
    if (res.status === 401 || res.status === 403) break;
  }
  throw lastError || new Error("the AI is busy");
}

/* ---------- Upload check (+ optional folder pick) ---------- */

const PROMPT = `You moderate uploads to a study-material app used by high-school students (around 14–17 years old).
Decide whether the upload is genuine school study material: class notes (typed or handwritten), textbook pages or chapters,
worksheets, past papers, assignments, study guides, diagrams, lab reports, revision sheets, or a link to an educational resource.
NOT allowed: memes, selfies or photos of people, chats/screenshots of conversations, games, music, entertainment, ads,
anything offensive, sexual, violent or hateful, or anything unrelated to schoolwork.
Use the folder path as context. Reply in JSON only.
- is_school_material: true or false
- confidence: 0 to 1
- reason: one short sentence a student would understand
- detected_subject: e.g. "English", "Physics", or "" if unclear
- text_excerpt: up to 1200 characters of the most important text you can read (used for search), or "" if none`;

const SORT_PROMPT = `
The student is uploading a pile of material from their teachers and wants it filed automatically.
Pick the single best folder for this file from the numbered list below. Prefer the most specific folder
(a chapter over a term, a term over a subject). Match on the topic the file actually covers, not just its file name.
- folder_index: the number of the best folder, or -1 if none fits
- folder_confidence: 0 to 1 — how sure you are that this is the right folder
Folders:
`;

const BASE_SCHEMA = {
  is_school_material: { type: "BOOLEAN" },
  confidence: { type: "NUMBER" },
  reason: { type: "STRING" },
  detected_subject: { type: "STRING" },
  text_excerpt: { type: "STRING" },
};
const BASE_REQUIRED = ["is_school_material", "confidence", "reason", "detected_subject", "text_excerpt"];

export async function checkUpload({ name, description, mimeType, folderPath, url, bytes, folderChoices }) {
  if (!process.env.GEMINI_API_KEY) return { status: "pending", verdict: { reason: "AI check not configured — waiting for admin review." }, excerpt: "" };

  const sorting = Array.isArray(folderChoices) && folderChoices.length > 0;
  const canRead = bytes && READABLE(mimeType) && bytes.length <= INLINE_LIMIT;
  let text = `${PROMPT}\n\nFolder: ${folderPath}\nFile name: ${name}\nDescription: ${description || "(none)"}\nType: ${url ? "link" : mimeType}${url ? `\nURL: ${url}` : ""}${!url && !canRead ? "\n(The file content could not be attached; judge from the name and folder only.)" : ""}`;
  if (sorting) text += SORT_PROMPT + folderChoices.map((f, i) => `${i}: ${f.path}`).join("\n");
  const parts = [{ text }];
  if (canRead) parts.push({ inline_data: { mime_type: mimeType, data: bytes.toString("base64") } });

  const schema = {
    type: "OBJECT",
    properties: sorting ? { ...BASE_SCHEMA, folder_index: { type: "INTEGER" }, folder_confidence: { type: "NUMBER" } } : BASE_SCHEMA,
    required: sorting ? [...BASE_REQUIRED, "folder_index", "folder_confidence"] : BASE_REQUIRED,
  };

  try {
    const verdict = await callGemini({ parts, schema });
    verdict.inspected = canRead ? "content" : url ? "link" : "name-only";

    let status = "pending";
    if (verdict.is_school_material && verdict.confidence >= 0.7 && (canRead || url)) status = "approved";
    if (!verdict.is_school_material && verdict.confidence >= 0.8) status = "rejected";

    let folder = null;
    if (sorting) {
      const pick = folderChoices[verdict.folder_index];
      if (pick) folder = { ...pick, confidence: Number(verdict.folder_confidence) || 0 };
    }
    return { status, verdict, folder, excerpt: (verdict.text_excerpt || "").slice(0, 4000) };
  } catch (error) {
    return { status: "pending", verdict: { reason: `AI check unavailable (${String(error.message).slice(0, 120)}). Waiting for admin review.` }, folder: null, excerpt: "" };
  }
}

/* ---------- Syllabus reader ---------- */

const SYLLABUS_PROMPT = `You read a school syllabus (it may be a PDF, a photo of a printed page, or pasted text) for a high-school grade.
Turn it into a folder plan for a study-notes app: subjects → terms (or exam periods) → chapters.
Rules:
- One entry per subject, with a short familiar name ("English", "Maths", "Physics", "Hindi"). Merge duplicates.
- terms: use the syllabus's own split if it has one ("Term 1", "SA1", "Half-yearly", "Final"). If it doesn't split
  the year, return exactly one term with name "".
- chapters: in syllabus order. Name them "Chapter N – Title" when the syllabus numbers them, otherwise just the title
  (e.g. a poem or novel name). Keep each name under 70 characters. Skip page numbers, marks and teaching weeks.
- Only include what is really in the syllabus. If it isn't a syllabus at all, return an empty subjects list and say why in note.
- note: one short sentence for the student (e.g. "Found 8 subjects split into Term 1 and Term 2").`;

const SYLLABUS_SCHEMA = {
  type: "OBJECT",
  properties: {
    note: { type: "STRING" },
    subjects: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          terms: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { name: { type: "STRING" }, chapters: { type: "ARRAY", items: { type: "STRING" } } },
              required: ["name", "chapters"],
            },
          },
        },
        required: ["name", "terms"],
      },
    },
  },
  required: ["note", "subjects"],
};

export async function readSyllabus({ gradeName, mimeType, bytes, text }) {
  const parts = [{ text: `${SYLLABUS_PROMPT}\n\nGrade: ${gradeName}${text ? `\n\nSyllabus text:\n${text.slice(0, 60000)}` : ""}` }];
  if (bytes) parts.push({ inline_data: { mime_type: mimeType, data: bytes.toString("base64") } });
  const plan = await callGemini({ parts, schema: SYLLABUS_SCHEMA, budgetMs: 50000 });
  const tidy = (s, max) => String(s || "").trim().replace(/\s+/g, " ").slice(0, max);
  const subjects = (plan.subjects || [])
    .slice(0, 25)
    .map((s) => ({
      name: tidy(s.name, 60),
      terms: (s.terms || []).slice(0, 6).map((t) => ({ name: tidy(t.name, 40), chapters: (t.chapters || []).map((c) => tidy(c, 80)).filter(Boolean).slice(0, 60) })),
    }))
    .filter((s) => s.name);
  return { note: tidy(plan.note, 200), subjects };
}
