"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteFile } from "@/app/actions";

// Two-step delete: "Delete" → "Yes, delete". Removes the file from StudyKaro and Google Drive.
export default function DeleteFileButton({ fileId, name, compact = false }) {
  const router = useRouter();
  const [stage, setStage] = useState("idle"); // idle | confirm | busy
  const [error, setError] = useState("");

  const remove = async () => {
    setStage("busy");
    setError("");
    try {
      const fd = new FormData();
      fd.set("fileId", fileId);
      const result = await deleteFile(fd);
      if (compact) router.refresh();
      else router.push(result?.href || "/");
    } catch {
      // Already gone (e.g. deleted in another tab) counts as done.
      setError("Couldn't delete it — refresh and try again.");
      setStage("confirm");
    }
  };

  if (stage === "idle")
    return (
      <button
        type="button"
        onClick={() => setStage("confirm")}
        className={compact ? "mr-2 rounded-md p-2 text-ink-soft hover:bg-red-600/10 hover:text-red-600" : "btn-ghost text-red-600"}
        aria-label={`Delete ${name}`}
        title="Delete"
      >
        <Trash2 size={16} /> {!compact && "Delete"}
      </button>
    );

  return (
    <span className={`flex flex-wrap items-center gap-2 ${compact ? "mr-2" : ""}`}>
      {!compact && <span className="text-sm">Delete for everyone?</span>}
      <button type="button" className="btn-danger" onClick={remove} disabled={stage === "busy"}>
        {stage === "busy" ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} {stage === "busy" ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" className="btn-ghost" onClick={() => setStage("idle")} disabled={stage === "busy"}>Cancel</button>
      {error && <span className="w-full text-sm text-red-600">{error}</span>}
    </span>
  );
}
