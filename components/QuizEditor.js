"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Eye, Loader2, Plus, Save, Sparkles, Trash2, Upload } from "lucide-react";
import { draftMoreQuestions, saveQuiz } from "@/app/quiz-actions";

const blank = (type = "mcq") =>
  type === "short" ? { type, prompt: "", accepted: [""], explanation: "" } : type === "truefalse" ? { type, prompt: "", options: ["True", "False"], answer: 0, explanation: "" } : { type, prompt: "", options: ["", "", "", ""], answer: 0, explanation: "" };

export default function QuizEditor({ quiz, backHref }) {
  const [meta, setMeta] = useState({ title: quiz.title, kind: quiz.kind, time_limit_min: quiz.time_limit_min ?? "" });
  const [qs, setQs] = useState(quiz.questions.length ? quiz.questions : [blank()]);
  const [status, setStatus] = useState(quiz.status);
  const [note, setNote] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [drafting, setDrafting] = useState(false);

  const edit = (k, patch) => {
    setQs((list) => list.map((q, j) => (j === k ? { ...q, ...patch } : q)));
    setDirty(true);
  };
  const move = (k, d) => {
    const j = k + d;
    if (j < 0 || j >= qs.length) return;
    const list = [...qs];
    [list[k], list[j]] = [list[j], list[k]];
    setQs(list);
    setDirty(true);
  };

  const save = (publish) =>
    start(async () => {
      setNote("");
      const res = await saveQuiz(quiz.id, { ...meta, questions: qs, publish });
      if (res?.error) return setNote(res.error);
      setStatus(res.status);
      setDirty(false);
      setNote(res.status === "published" ? `Published — students can take it now (${res.count} questions).` : `Saved as a draft (${res.count} questions). Only teachers can see it.`);
    });

  const more = async () => {
    setDrafting(true);
    setNote("");
    const res = await draftMoreQuestions(quiz.id, 5, qs.map((q) => q.prompt));
    setDrafting(false);
    if (res?.error) return setNote(res.error);
    setQs((list) => [...list.filter((q) => q.prompt.trim()), ...res.questions]);
    setDirty(true);
    setNote(`Added ${res.questions.length} AI questions at the end — check them before publishing.`);
  };

  return (
    <div className="space-y-5">
      <div className="card grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <label className="block">
          <span className="label">Title</span>
          <input className="input mt-1" value={meta.title} onChange={(e) => { setMeta({ ...meta, title: e.target.value }); setDirty(true); }} maxLength={120} />
        </label>
        <label className="block">
          <span className="label">Type</span>
          <select className="input mt-1" value={meta.kind} onChange={(e) => { setMeta({ ...meta, kind: e.target.value }); setDirty(true); }}>
            <option value="practice">Practice</option>
            <option value="test">Test</option>
          </select>
        </label>
        <label className="block">
          <span className="label">Timer (minutes)</span>
          <input className="input mt-1" type="number" min="0" max="240" placeholder="None" value={meta.time_limit_min} onChange={(e) => { setMeta({ ...meta, time_limit_min: e.target.value }); setDirty(true); }} />
        </label>
      </div>

      <ol className="space-y-4">
        {qs.map((q, k) => (
          <li key={k} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg">Q{k + 1}</span>
              <select className="input w-auto" value={q.type} onChange={(e) => edit(k, { ...blank(e.target.value), prompt: q.prompt, explanation: q.explanation })} aria-label="Question type">
                <option value="mcq">Multiple choice</option>
                <option value="truefalse">True / false</option>
                <option value="short">Short answer</option>
              </select>
              <span className="ml-auto flex gap-1">
                <button type="button" className="rounded-md p-2 text-ink-soft hover:bg-ink/5" onClick={() => move(k, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
                <button type="button" className="rounded-md p-2 text-ink-soft hover:bg-ink/5" onClick={() => move(k, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
                <button type="button" className="rounded-md p-2 text-ink-soft hover:bg-pen/10 hover:text-pen" onClick={() => { setQs(qs.filter((_, j) => j !== k)); setDirty(true); }} aria-label="Delete question"><Trash2 size={16} /></button>
              </span>
            </div>
            <textarea className="input mt-3 min-h-[64px] py-2" placeholder="Question" value={q.prompt} onChange={(e) => edit(k, { prompt: e.target.value })} maxLength={600} />
            {q.type === "short" ? (
              <label className="mt-3 block">
                <span className="label">Accepted answers (comma-separated)</span>
                <input className="input mt-1" value={(q.accepted || []).join(", ")} onChange={(e) => edit(k, { accepted: e.target.value.split(",").map((s) => s.trim()) })} placeholder="e.g. photosynthesis, photo-synthesis" />
              </label>
            ) : (
              <div className="mt-3 space-y-2" role="radiogroup" aria-label="Correct answer">
                {q.options.map((o, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input type="radio" name={`a${k}`} checked={q.answer === j} onChange={() => edit(k, { answer: j })} aria-label={`Option ${j + 1} is correct`} className="h-4 w-4 accent-[rgb(var(--leaf))]" />
                    <input className="input" value={o} disabled={q.type === "truefalse"} onChange={(e) => edit(k, { options: q.options.map((x, m) => (m === j ? e.target.value : x)) })} placeholder={`Option ${String.fromCharCode(65 + j)}`} maxLength={200} />
                    {q.type === "mcq" && q.options.length > 2 && (
                      <button type="button" className="rounded-md p-2 text-ink-soft hover:text-pen" onClick={() => edit(k, { options: q.options.filter((_, m) => m !== j), answer: q.answer >= j && q.answer > 0 ? q.answer - 1 : q.answer })} aria-label="Remove option"><Trash2 size={14} /></button>
                    )}
                  </div>
                ))}
                {q.type === "mcq" && q.options.length < 6 && (
                  <button type="button" className="text-sm text-ballpoint" onClick={() => edit(k, { options: [...q.options, ""] })}>+ Add option</button>
                )}
                <p className="meta">Select the circle next to the correct answer.</p>
              </div>
            )}
            <input className="input mt-3" placeholder="Explanation shown after answering (optional)" value={q.explanation || ""} onChange={(e) => edit(k, { explanation: e.target.value })} maxLength={600} />
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => { setQs([...qs, blank()]); setDirty(true); }}><Plus size={16} /> Add question</button>
        <button type="button" className="btn-ghost" onClick={more} disabled={drafting}>{drafting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} className="text-ballpoint" />} {drafting ? "Writing questions…" : "Add 5 AI questions"}</button>
      </div>

      <div className="sticky bottom-3 z-20 card flex flex-wrap items-center gap-2 p-3 shadow-lg">
        <span className={`stamp ${status === "published" ? "stamp-green" : "stamp-amber"}`}>{status === "published" ? "Published" : "Draft"}</span>
        <span className="min-w-0 flex-1 text-sm text-ink-soft" role="status">{note || (dirty ? "Unsaved changes" : "")}</span>
        <Link href={`/quiz/${quiz.id}`} className="btn-ghost"><Eye size={16} /> Preview</Link>
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => save(status === "published" ? undefined : false)}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
        </button>
        {status === "published" ? (
          <button type="button" className="btn-ghost" disabled={pending} onClick={() => save(false)}>Unpublish</button>
        ) : (
          <button type="button" className="btn-primary" disabled={pending} onClick={() => save(true)}><Upload size={16} /> Publish</button>
        )}
        <Link href={backHref} className="text-sm text-ink-soft underline">Back to chapter</Link>
      </div>
    </div>
  );
}
