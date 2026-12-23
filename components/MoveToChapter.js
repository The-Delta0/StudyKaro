"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderInput } from "lucide-react";

// Teachers: move a material to another chapter of the same class.
export default function MoveToChapter({ fileId, folders, current }) {
  const router = useRouter();
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="input w-auto max-w-full text-sm" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Move to chapter">
        <option value="">Move to chapter…</option>
        {folders.filter((f) => f.id !== current).map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}
      </select>
      <button
        type="button"
        className="btn-ghost"
        disabled={!to}
        onClick={async () => {
          const res = await fetch("/api/upload/move", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId, folderId: to }) });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) return setMsg(json.error || "Couldn't move it.");
          setMsg("Moved.");
          router.refresh();
        }}
      >
        <FolderInput size={16} /> Move
      </button>
      {msg && <span className="text-sm text-ink-soft">{msg}</span>}
    </div>
  );
}
