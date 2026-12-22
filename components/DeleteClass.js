"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { adminDeleteSpace } from "@/app/actions";

// Deleting a class removes every folder and file in it, so the admin types its name first.
export default function DeleteClass({ spaceId, name }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim().toLowerCase() === name.trim().toLowerCase();

  if (!open)
    return (
      <button type="button" className="mt-3 inline-flex items-center gap-1 text-xs text-red-600 hover:underline" onClick={() => setOpen(true)}>
        <Trash2 size={13} /> Delete class
      </button>
    );

  return (
    <form
      className="mt-3 space-y-2 rounded-md border border-red-600/40 p-3"
      action={async (fd) => {
        setBusy(true);
        setError("");
        try {
          await adminDeleteSpace(fd);
        } catch (e) {
          setError(e.message);
          setBusy(false);
        }
      }}
    >
      <p className="text-sm">
        This deletes <strong>{name}</strong> with all its folders, files and members, and its Google Drive folder. It can't be undone.
      </p>
      <input type="hidden" name="spaceId" value={spaceId} />
      <input name="confirm" className="input" placeholder={`Type ${name} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-danger" disabled={!matches || busy}>{busy ? "Deleting…" : "Delete forever"}</button>
        <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setTyped(""); }}>Cancel</button>
      </div>
    </form>
  );
}
