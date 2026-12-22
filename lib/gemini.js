import "server-only";

/*
 * AI upload check with Gemini. It reads the file (PDFs, images, plain text up to ~15 MB) and
 * answers: is this school study material? Anything it can't read, or isn't sure about,
 * goes to the admin review queue instead of being published.
 */

const INLINE_LIMIT = 15 * 1024 * 1024;
const READABLE = (mime) => mime === "application/pdf" || (mime || "").startsWith("image/") || mime === "text/plain";

const PROMPT = `You moderate uploads to a private study-material app used by high-school students (around 14–17 years old).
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

const SCHEMA = {
  type: "OBJECT",
  properties: {
    is_school_material: { type: "BOOLEAN" },
    confidence: { type: "NUMBER" },
    reason: { type: "STRING" },
    detected_subject: { type: "STRING" },
    text_excerpt: { type: "STRING" },
  },
  required: ["is_school_material", "confidence", "reason", "detected_subject", "text_excerpt"],
};

export async function checkUpload({ name, description, mimeType, folderPath, url, bytes }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { status: "pending", verdict: { reason: "AI check not configured — waiting for admin review." }, excerpt: "" };

  const canRead = bytes && READABLE(mimeType) && bytes.length <= INLINE_LIMIT;
  const parts = [
    {
      text: `${PROMPT}\n\nFolder: ${folderPath}\nFile name: ${name}\nDescription: ${description || "(none)"}\nType: ${url ? "link" : mimeType}${url ? `\nURL: ${url}` : ""}${!url && !canRead ? "\n(The file content could not be attached; judge from the name and folder only.)" : ""}`,
    },
  ];
  if (canRead) parts.push({ inline_data: { mime_type: mimeType, data: bytes.toString("base64") } });

  try {
    // Google retires model names now and then — try the configured one, then known-good fallbacks.
    const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"].filter(Boolean))];
    let json, lastError;
    for (const model of models) {
      let res;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0 },
        }),
        });
      } catch (e) {
        lastError = new Error(`${model} took too long`);
        continue; // slow or unreachable — try the next model
      }
      const body = await res.json().catch(() => ({}));
      if (res.ok) { json = body; break; }
      lastError = new Error(body.error?.message || `Gemini ${res.status}`);
      // Move on when the model is retired (400/404), busy (429/503) or having a bad moment (500); stop on key problems.
      if (res.status === 401 || res.status === 403) break;
    }
    if (!json) throw lastError;
    const verdict = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
    verdict.inspected = canRead ? "content" : url ? "link" : "name-only";

    let status = "pending";
    if (verdict.is_school_material && verdict.confidence >= 0.7 && (canRead || url)) status = "approved";
    if (!verdict.is_school_material && verdict.confidence >= 0.8) status = "rejected";
    return { status, verdict, excerpt: (verdict.text_excerpt || "").slice(0, 4000) };
  } catch (error) {
    return { status: "pending", verdict: { reason: `AI check unavailable (${String(error.message).slice(0, 120)}). Waiting for admin review.` }, excerpt: "" };
  }
}
