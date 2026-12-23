"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw, Timer, XCircle } from "lucide-react";
import { submitAttempt } from "@/app/quiz-actions";

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Plays a quiz one question at a time. Answers stay on the server until the student submits.
export default function QuizRunner({ quiz, backHref, best }) {
  const qs = quiz.questions;
  const [phase, setPhase] = useState("intro"); // intro | play | done
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(() => qs.map(() => null));
  const [startedAt, setStartedAt] = useState(null);
  const [left, setLeft] = useState(quiz.time_limit_min ? quiz.time_limit_min * 60 : null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const submit = useCallback(() => {
    start(async () => {
      setError("");
      try {
        const res = await submitAttempt(quiz.id, answers, startedAt);
        setResult(res);
        setPhase("done");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch {
        setError("Couldn't submit — check your connection and try again.");
      }
    });
  }, [answers, quiz.id, startedAt]);

  useEffect(() => {
    if (phase !== "play" || left === null) return undefined;
    if (left <= 0) {
      submit();
      return undefined;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, submit]);

  const set = (v) => setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
  const answered = answers.filter((a) => a !== null && a !== "").length;

  if (phase === "intro")
    return (
      <div className="card mx-auto max-w-xl p-6 text-center">
        <p className="label">{quiz.kind === "test" ? "Test" : "Practice"}{quiz.source === "ai" ? " · made with AI" : ""}</p>
        <h1 className="mt-2 text-3xl">{quiz.title}</h1>
        <p className="mt-3 text-ink-soft">
          {qs.length} question{qs.length === 1 ? "" : "s"}
          {quiz.time_limit_min ? ` · ${quiz.time_limit_min} minute timer` : " · no time limit"}
        </p>
        {best !== null && best !== undefined && <p className="meta mt-2">Your best so far: {Math.round(best * 100)}%</p>}
        <button
          type="button"
          className="btn-primary mt-6"
          onClick={() => {
            setStartedAt(new Date().toISOString());
            setPhase("play");
          }}
        >
          Start
        </button>
      </div>
    );

  if (phase === "done" && result) {
    const pct = result.total ? Math.round((result.score / result.total) * 100) : 0;
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card p-6 text-center">
          <p className="label">Your score</p>
          <p className="mt-1 font-display text-6xl">{result.score}<span className="text-3xl text-ink-soft">/{result.total}</span></p>
          <p className="mt-2 font-hand text-3xl text-pen">{pct >= 90 ? "Brilliant!" : pct >= 70 ? "Nicely done!" : pct >= 40 ? "Getting there." : "Keep practising — you've got this."}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-ghost" onClick={() => { setAnswers(qs.map(() => null)); setI(0); setResult(null); setLeft(quiz.time_limit_min ? quiz.time_limit_min * 60 : null); setStartedAt(new Date().toISOString()); setPhase("play"); }}>
              <RotateCcw size={16} /> Try again
            </button>
            <Link href={backHref} className="btn-primary">Back to chapter</Link>
          </div>
        </div>
        <ol className="mt-6 space-y-3">
          {qs.map((q, k) => {
            const r = result.results[k];
            const mine = answers[k];
            return (
              <li key={k} className="card p-4">
                <p className="flex gap-2 font-medium">
                  {r.correct ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-leaf" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-pen" />}
                  <span>{k + 1}. {q.prompt}</span>
                </p>
                <p className="mt-2 pl-7 text-sm">
                  <span className="text-ink-soft">Your answer: </span>
                  {mine === null || mine === "" ? <em>skipped</em> : q.type === "short" ? mine : q.options[mine]}
                </p>
                {!r.correct && (
                  <p className="pl-7 text-sm"><span className="text-ink-soft">Correct: </span><strong>{q.type === "short" ? r.answer : q.options[r.answer]}</strong></p>
                )}
                {r.explanation && <p className="mt-2 pl-7 text-sm text-ink-soft">{r.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const q = qs[i];
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="meta">Question {i + 1} of {qs.length}</p>
        {left !== null && (
          <p className={`flex items-center gap-1 font-mono text-sm ${left < 60 ? "text-pen" : ""}`} aria-live="off"><Timer size={15} /> {fmt(Math.max(0, left))}</p>
        )}
      </div>
      <div className="mb-4 flex gap-1" aria-hidden="true">
        {qs.map((_, k) => (
          <button key={k} type="button" tabIndex={-1} onClick={() => setI(k)} className={`h-1.5 flex-1 rounded-full ${k === i ? "bg-ink" : answers[k] !== null && answers[k] !== "" ? "bg-ballpoint/60" : "bg-ink/10"}`} />
        ))}
      </div>
      <div className="card p-5 sm:p-6">
        <h2 className="font-sans text-lg font-semibold leading-snug">{q.prompt}</h2>
        {q.type === "short" ? (
          <input className="input mt-4" value={answers[i] ?? ""} onChange={(e) => set(e.target.value)} placeholder="Type your answer" maxLength={200} aria-label="Your answer" autoFocus />
        ) : (
          <div className="mt-4 grid gap-2" role="radiogroup" aria-label="Answer options">
            {q.options.map((o, k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={answers[i] === k}
                onClick={() => set(k)}
                className={`flex min-h-[48px] items-center gap-3 rounded-md border px-4 py-2 text-left transition ${answers[i] === k ? "border-ballpoint bg-ballpoint/10" : "border-line hover:border-ink/40"}`}
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs ${answers[i] === k ? "border-ballpoint bg-ballpoint text-white" : "border-line"}`}>{String.fromCharCode(65 + k)}</span>
                {o}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-ghost" onClick={() => setI(i - 1)} disabled={i === 0}><ArrowLeft size={16} /> Back</button>
        {i < qs.length - 1 ? (
          <button type="button" className="btn-primary" onClick={() => setI(i + 1)}>Next <ArrowRight size={16} /></button>
        ) : (
          <button type="button" className="btn-primary" onClick={submit} disabled={pending}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Submit ({answered}/{qs.length} answered)
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-pen" role="alert">{error}</p>}
    </div>
  );
}
