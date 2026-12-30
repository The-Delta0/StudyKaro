"use client";
import { useState } from "react";
import { saveTextbook } from "@/app/account-actions";
import { matchSyllabus } from "@/lib/textbook";

const MAX_MB = 300;
const PAGES = 30; // contents pages are always near the front

// Reads the book in the browser, so a whole textbook never has to be uploaded.
async function readFront(file, onProgress) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const outline = [];
  for (const item of (await doc.getOutline()) || []) {
    let page = null;
    try {
      const dest = typeof item.dest === "string" ? await doc.getDestination(item.dest) : item.dest;
      if (dest) page = (await doc.getPageIndex(dest[0])) + 1;
    } catch {}
    outline.push({ title: item.title.trim(), page });
  }
  let text = "";
  const last = Math.min(PAGES, doc.numPages);
  for (let n = 1; n <= last && text.length < 40000; n++) {
    onProgress(`Reading page ${n} of ${last}…`);
    const content = await (await doc.getPage(n)).getTextContent();
    text += content.items.map((i) => i.str + (i.hasEOL ? "\n" : " ")).join("") + "\n";
  }
  await doc.destroy();
  return { outline, text };
}

export default function TextbookPicker({ spaceId, syllabus, classLabel }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [chapters, setChapters] = useState(null);
  const [typed, setTyped] = useState("");

  const show = (found) => {
    const withMatch = found.map((c) => ({ ...c, match: matchSyllabus(c.title, syllabus) }));
    const anyMatch = withMatch.some((c) => c.match);
    setChapters(withMatch.map((c) => ({ ...c, checked: anyMatch ? Boolean(c.match) : false })));
  };

  const pick = async (file) => {
    if (!file) return;
    setError("");
    setChapters(null);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That book is over ${MAX_MB} MB. Try a smaller copy.`);
    setTitle(file.name.replace(/\.pdf$/i, ""));
    setBusy("Opening your book…");
    try {
      const head = await file.slice(0, 5).text();
      if (head !== "%PDF-") throw new Error("That isn't a PDF. Choose the textbook's PDF file.");
      const { outline, text } = await readFront(file, setBusy);
      if (outline.length >= 3) show(outline.slice(0, 80));
      else {
        setBusy("Finding the chapters…");
        const res = await fetch("/api/textbook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        show(body.chapters);
      }
    } catch (e) {
      setError(e.message || "We couldn't read that book.");
    }
    setBusy("");
  };

  const save = async () => {
    setBusy("Saving…");
    const res = await saveTextbook({ title, chapters: chapters.filter((c) => c.checked) });
    setBusy("");
    if (res.error) return setError(res.error);
    setChapters(null);
    setTyped("");
  };

  return (
    <section className="card p-5">
      <h3 className="text-lg">Add a textbook</h3>
      <p className="mt-1 text-sm text-ink-soft">Choose the PDF, then tick the chapters you have this year. The book stays on your device.</p>
      <label className="mt-3 block">
        <span className="sr-only">Textbook PDF</span>
        <input type="file" accept="application/pdf" disabled={Boolean(busy)} onChange={(e) => pick(e.target.files[0])} className="block w-full text-sm" />
      </label>
      {busy && <p className="mt-3 text-sm" role="status">{busy}</p>}
      {error && <p className="mt-3 text-sm text-pen" role="alert">{error}</p>}

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer underline">Or type the chapters yourself</summary>
        <textarea className="input mt-2 py-2" rows={5} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="One chapter on each line" />
        <button type="button" className="btn-ghost mt-2" onClick={() => show(typed.split("\n").map((t) => ({ title: t.trim() })).filter((c) => c.title))}>Show the list</button>
      </details>

      {chapters && (
        <div className="mt-5">
          <label className="block text-sm font-semibold">
            Book name
            <input className="input mt-1 font-normal" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <p className="mt-3 text-sm">
            {chapters.some((c) => c.match)
              ? `We ticked the chapters that are in the ${classLabel} syllabus. Change any that are wrong.`
              : "Nothing matched your class syllabus, so tick your chapters."}
          </p>
          <div className="mt-2 flex gap-3 text-sm">
            <button type="button" className="underline" onClick={() => setChapters(chapters.map((c) => ({ ...c, checked: true })))}>Tick all</button>
            <button type="button" className="underline" onClick={() => setChapters(chapters.map((c) => ({ ...c, checked: false })))}>Untick all</button>
          </div>
          <ul className="ruled mt-2">
            {chapters.map((c, i) => (
              <li key={i}>
                <label className="flex min-h-[44px] items-center gap-3 py-1.5 text-sm">
                  <input type="checkbox" className="h-5 w-5 shrink-0" checked={c.checked} onChange={() => setChapters(chapters.map((x, k) => (k === i ? { ...x, checked: !x.checked } : x)))} />
                  <span className="flex-1">
                    {c.title}
                    {c.match && <span className="block text-ink-soft">In your syllabus: {c.match}</span>}
                  </span>
                  {c.page && <span className="text-ink-soft">page {c.page}</span>}
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-primary mt-4" onClick={save} disabled={Boolean(busy)}>Save my chapters</button>
        </div>
      )}
    </section>
  );
}
