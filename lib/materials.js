// The kinds of learning material a chapter can hold — shared by server and browser code.
export const MATERIAL_TYPES = [
  { key: "notes", label: "Notes", one: "Notes", color: "#b7791f", hint: "Study notes and summaries" },
  { key: "pdf", label: "PDFs", one: "PDF", color: "#c43e28", hint: "Textbook chapters and reference PDFs" },
  { key: "video", label: "Videos", one: "Video", color: "#7c3aed", hint: "Video lessons, animations and 3D models" },
  { key: "slides", label: "Presentations", one: "Presentation", color: "#ea580c", hint: "Slides from class" },
  { key: "worksheet", label: "Worksheets", one: "Worksheet", color: "#2e7d50", hint: "Assignments and worksheets" },
  { key: "practice", label: "Practice", one: "Practice", color: "#264aba", hint: "Practice questions and quizzes" },
  { key: "test", label: "Tests", one: "Test", color: "#9d174d", hint: "Tests and assessments" },
];
export const TYPE = Object.fromEntries(MATERIAL_TYPES.map((t) => [t.key, t]));
export const isType = (k) => Boolean(TYPE[k]);

// Turns a video / 3D link into something that can play inside the page.
export function embedFor(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") return { provider: "YouTube", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}` };
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    if (id) return { provider: "YouTube", src: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (host === "vimeo.com") {
    const id = u.pathname.match(/\/(\d+)/)?.[1];
    if (id) return { provider: "Vimeo", src: `https://player.vimeo.com/video/${id}` };
  }
  if (host === "sketchfab.com") {
    const id = u.pathname.match(/([0-9a-f]{32})/)?.[1];
    if (id) return { provider: "Sketchfab 3D", src: `https://sketchfab.com/models/${id}/embed`, three: true };
  }
  if (host === "phet.colorado.edu" && u.pathname.includes("/sims/html/")) return { provider: "PhET simulation", src: u.href, three: true };
  if (host === "docs.google.com" && /\/(presentation|document)\//.test(u.pathname)) {
    return { provider: "Google", src: u.href.replace(/\/(edit|view)[^/]*$/, "/preview") };
  }
  return null;
}
