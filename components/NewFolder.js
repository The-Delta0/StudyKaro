"use client";
import { useRef, useState } from "react";
import { FolderPlus, Loader2 } from "lucide-react";
import { createFolder } from "@/app/actions";

export default function NewFolder({ spaceId, parentId, label = "New folder", kind = "chapter", placeholder, action = createFolder }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false); // stops a double click from making the folder twice

  const submit = async (e) => {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await action(new FormData(e.currentTarget));
      if (res?.error) setError(res.error);
      else setOpen(false);
    } catch {
      setError("Couldn't create it. Check your connection and try again.");
    }
    sending.current = false;
    setBusy(false);
  };

  if (!open)
    return (
      <button type="button" onClick={() => { setError(""); setOpen(true); }} className="btn-ghost">
        <FolderPlus size={16} /> {label}
      </button>
    );
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      {spaceId && <input type="hidden" name="spaceId" value={spaceId} />}
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <input type="hidden" name="kind" value={kind} />
      <input name="name" className="input w-56" aria-label="Name" placeholder={placeholder || (parentId ? (kind === "section" ? "e.g. Term 2" : "e.g. Chapter 4 – Light") : "e.g. Physics")} autoFocus required maxLength={80} />
      <button className="btn-primary" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} {busy ? "Creating…" : "Create"}</button>
      <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
      {error && <p className="w-full text-sm text-pen" role="alert">{error}</p>}
    </form>
  );
}
