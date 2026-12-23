"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

/*
 * Runs a server action from a small form and shows its friendly error, if any.
 * The action returns { error } when something is wrong, or redirects when done.
 */
export default function ActionButton({ action, fields = {}, children, className = "btn-primary", busyText = "Working…", note }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="inline-flex flex-col items-start gap-1"
      action={(fd) =>
        start(async () => {
          setError("");
          const res = await action(fd);
          if (res?.error) setError(res.error);
        })
      }
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className={className} disabled={pending}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : null}
        {pending ? busyText : children}
      </button>
      {pending && note && <span className="text-xs text-ink-soft">{note}</span>}
      {error && <span className="max-w-xs text-xs text-pen" role="alert">{error}</span>}
    </form>
  );
}
