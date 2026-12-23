"use client";

import { useState, useTransition } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, Circle } from "lucide-react";
import { toggleBookmark, toggleComplete } from "@/app/actions";

export function DoneButton({ fileId, initial, compact = false }) {
  const [done, setDone] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => setDone(await toggleComplete(fileId)))}
      className={compact ? `rounded-md p-2 ${done ? "text-leaf" : "text-ink-soft hover:text-ink"}` : done ? "btn border border-leaf/50 bg-leaf/10 text-leaf" : "btn-primary"}
      aria-pressed={done}
      aria-label={done ? "Marked as done — click to undo" : "Mark as done"}
      title={done ? "Done" : "Mark as done"}
    >
      {done ? <CheckCircle2 size={compact ? 20 : 16} /> : <Circle size={compact ? 20 : 16} />}
      {!compact && (done ? "Done" : "Mark as done")}
    </button>
  );
}

export function BookmarkButton({ fileId, initial }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => setOn(await toggleBookmark(fileId)))} className="btn-ghost" aria-pressed={on} aria-label={on ? "Remove bookmark" : "Bookmark"}>
      {on ? <BookmarkCheck size={16} className="text-pen" /> : <Bookmark size={16} />} {on ? "Saved" : "Save"}
    </button>
  );
}
