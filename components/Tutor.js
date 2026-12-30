"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles, X } from "lucide-react";

const STARTERS = ["Explain this chapter simply", "What are the 5 most important points?", "Give me one tricky question to try", "I don't understand…"];

// Renders the tutor's light formatting (**bold**, bullet lines) without HTML.
function Rich({ text }) {
  return text.split("\n").map((line, i) => {
    const bullet = /^\s*([-*•]|\d+\.)\s+/.test(line);
    const body = line.replace(/^\s*([-*•])\s+/, "");
    const parts = body.split(/(\*\*[^*]+\*\*)/g).map((p, k) => (p.startsWith("**") && p.endsWith("**") ? <strong key={k}>{p.slice(2, -2)}</strong> : p));
    if (!line.trim()) return <div key={i} className="h-2" />;
    return bullet ? (
      <div key={i} className="flex gap-2 pl-1"><span aria-hidden="true">•</span><span>{parts}</span></div>
    ) : (
      <p key={i}>{parts}</p>
    );
  });
}

export default function Tutor({ folderId, chapterName, floating = false }) {
  const [open, setOpen] = useState(!floating);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (q) => {
    const question = (q ?? text).trim();
    if (!question || busy) return;
    const next = [...messages, { role: "user", content: question }];
    setMessages(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folderId, messages: next }) });
      const json = await res.json().catch(() => ({ error: "Something went wrong." }));
      if (!res.ok) throw new Error(json.error);
      setMessages([...next, { role: "assistant", content: json.reply }]);
    } catch (e) {
      setError(e.message);
      setMessages(messages);
      setText(question);
    }
    setBusy(false);
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary fixed bottom-5 right-5 z-40 shadow-lg">
        <Sparkles size={16} /> Ask the tutor
      </button>
    );

  return (
    <section className={`card flex flex-col overflow-hidden ${floating ? "fixed inset-x-3 bottom-3 z-40 max-h-[75vh] shadow-2xl sm:left-auto sm:w-[26rem]" : "h-[34rem]"}`} aria-label="AI tutor">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Sparkles size={16} className="text-ballpoint" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.0625rem] leading-tight">Ask the tutor</p>
          <p className="meta truncate">Answers from {chapterName}</p>
        </div>
        {floating && (
          <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1.5 text-ink-soft hover:bg-ink/5" aria-label="Close tutor"><X size={16} /></button>
        )}
      </header>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4 text-[0.90625rem] leading-relaxed" aria-live="polite">
        {!messages.length && (
          <div>
            <p className="text-ink-soft">Stuck on something? Ask anything about this chapter.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" onClick={() => (s.endsWith("…") ? setText(s.replace("…", " ")) : send(s))} className="rounded-full border border-line px-3 py-1.5 text-left text-[0.8125rem] hover:border-ink/40">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-8 rounded-lg rounded-br-sm bg-ink px-3 py-2 text-paper">{m.content}</div>
          ) : (
            <div key={i} className="mr-4 space-y-1 rounded-lg rounded-bl-sm bg-ballpoint/10 px-3 py-2"><Rich text={m.content} /></div>
          ),
        )}
        {busy && <p className="flex items-center gap-2 text-ink-soft"><Loader2 size={15} className="animate-spin" /> Thinking…</p>}
        {error && <p className="text-sm text-pen" role="alert">{error}</p>}
      </div>
      <form
        className="flex gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" maxLength={1000} aria-label="Your question" />
        <button className="btn-primary shrink-0 px-3" disabled={busy || !text.trim()} aria-label="Send"><Send size={16} /></button>
      </form>
    </section>
  );
}
