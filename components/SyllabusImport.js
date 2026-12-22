"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, FileText, FolderTree, Loader2, Upload, X } from "lucide-react";

// Photos are shrunk in the browser so they fit under the server's 4 MB limit.
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.85));
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

export default function SyllabusImport({ spaceId, gradeName }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [showText, setShowText] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | reading | review | saving | done | error
  const [message, setMessage] = useState("");
  const [plan, setPlan] = useState(null);
  const [open, setOpen] = useState({});

  const read = async () => {
    setPhase("reading");
    setMessage("");
    try {
      const fd = new FormData();
      fd.set("spaceId", spaceId);
      if (file) fd.set("file", file.type.startsWith("image/") ? await shrinkImage(file) : file);
      if (text.trim()) fd.set("text", text.trim());
      const res = await fetch("/api/syllabus/read", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({ error: "Something went wrong — try again." }));
      if (!res.ok) throw new Error(json.error);
      setPlan({ note: json.note, subjects: json.subjects.map((s) => ({ ...s, keep: true })) });
      setPhase("review");
    } catch (error) {
      setPhase("error");
      setMessage(error.message);
    }
  };

  const save = async () => {
    setPhase("saving");
    try {
      const subjects = plan.subjects.filter((s) => s.keep && s.name.trim());
      const res = await fetch("/api/syllabus/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spaceId, subjects }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMessage(
        json.created || json.renamed
          ? `Made ${json.created} new folder${json.created === 1 ? "" : "s"}${json.renamed ? ` and named ${json.renamed} chapter${json.renamed === 1 ? "" : "s"}` : ""}.`
          : "Everything in this syllabus was already there — nothing new to add."
      );
      setPhase("done");
    } catch (error) {
      setPhase("review");
      setMessage(error.message);
    }
  };

  const setSubject = (i, patch) => setPlan((p) => ({ ...p, subjects: p.subjects.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const chapterCount = (s) => s.terms.reduce((n, t) => n + t.chapters.length, 0);

  if (phase === "done")
    return (
      <div className="card p-6">
        <p className="font-hand text-3xl text-pen">Done!</p>
        <p className="mt-1">{message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/c/${spaceId}`} className="btn-primary">See {gradeName}'s folders</Link>
          <Link href={`/c/${spaceId}/sort`} className="btn-ghost">Now sort your teacher files →</Link>
        </div>
      </div>
    );

  if ((phase === "review" || phase === "saving") && plan)
    return (
      <div className="space-y-4">
        <div className="card p-4">
          <p className="text-sm">{plan.note}</p>
          <p className="meta mt-1">Untick anything you don't want, or fix a subject name. Folders that already exist are reused; nothing gets deleted.</p>
        </div>
        <ul className="space-y-2">
          {plan.subjects.map((s, i) => (
            <li key={i} className={`card p-3 ${s.keep ? "" : "opacity-50"}`}>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={s.keep} onChange={(e) => setSubject(i, { keep: e.target.checked })} aria-label={`Include ${s.name}`} />
                <input className="input h-9 max-w-xs flex-1 py-1" value={s.name} onChange={(e) => setSubject(i, { name: e.target.value })} maxLength={60} aria-label="Subject name" />
                <button type="button" className="ml-auto flex items-center gap-1 text-sm text-ink-soft" onClick={() => setOpen({ ...open, [i]: !open[i] })}>
                  {chapterCount(s)} chapters {open[i] ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>
              </div>
              {open[i] && (
                <div className="mt-2 space-y-2 pl-7 text-sm">
                  {s.terms.map((t, k) => (
                    <div key={k}>
                      {t.name && <p className="font-medium">{t.name}</p>}
                      <ul className={`${t.name ? "pl-4" : ""} text-ink-soft`}>
                        {t.chapters.map((c, m) => <li key={m}>· {c}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {message && <p className="text-sm text-red-600">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={save} disabled={phase === "saving" || !plan.subjects.some((s) => s.keep)}>
            {phase === "saving" ? <Loader2 size={16} className="animate-spin" /> : <FolderTree size={16} />} Make these folders
          </button>
          <button type="button" className="btn-ghost" onClick={() => { setPlan(null); setPhase("idle"); setMessage(""); }}>Start over</button>
        </div>
      </div>
    );

  const reading = phase === "reading";
  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()} disabled={reading}>
          <Upload size={16} /> Choose syllabus
        </button>
        <span className="text-xs text-ink-soft">PDF or a photo of the page · up to 4 MB</span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) setFile(picked);
          }}
        />
      </div>
      {file && (
        <p className="flex items-center gap-2 text-sm">
          <FileText size={16} className="text-ballpoint" /> {file.name}
          <button type="button" onClick={() => setFile(null)} className="rounded p-1 text-ink-soft hover:bg-ink/5" aria-label="Remove file"><X size={14} /></button>
        </p>
      )}
      {showText ? (
        <textarea className="input min-h-40" placeholder="Paste the syllabus here — subjects, terms and chapter names" value={text} onChange={(e) => setText(e.target.value)} />
      ) : (
        <button type="button" className="text-sm text-ballpoint underline" onClick={() => setShowText(true)}>…or paste it as text</button>
      )}
      <div>
        <button type="button" className="btn-primary" onClick={read} disabled={reading || (!file && !text.trim())}>
          {reading ? <Loader2 size={16} className="animate-spin" /> : <FolderTree size={16} />} {reading ? "Reading the syllabus…" : "Plan my folders"}
        </button>
        {reading && <p className="meta mt-2">This takes about 20 seconds.</p>}
        {phase === "error" && <p className="mt-2 text-sm text-red-600">{message}</p>}
      </div>
    </div>
  );
}
