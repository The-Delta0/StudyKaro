"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, Loader2, Upload, XCircle } from "lucide-react";
import { uploadToDrive } from "@/components/UploadPanel";
import NewFolder from "@/components/NewFolder";
import { addMyLink, createMyFolder } from "@/app/my-actions";

const post = async (url, body) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong. Try again.");
  return json;
};

// Upload files, save a link, or make a folder in the place you're looking at.
export default function MyAdd({ folderId = null, canNest = true }) {
  const router = useRouter();
  const input = useRef(null);
  const busy = useRef(false);
  const [items, setItems] = useState([]);
  const [working, setWorking] = useState(false);
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState("");

  const upload = async (list) => {
    const files = Array.from(list || []).slice(0, 40);
    if (!files.length || busy.current) return;
    busy.current = true;
    setWorking(true);
    setItems(files.map((f) => ({ name: f.name, state: "waiting", note: "Waiting…" })));
    const set = (i, patch) => setItems((all) => all.map((it, k) => (k === i ? { ...it, ...patch } : it)));
    for (const [i, file] of files.entries()) {
      try {
        set(i, { state: "working", note: "Starting…" });
        const start = await post("/api/my/start", { folderId, name: file.name, mimeType: file.type, size: file.size });
        const saved = await uploadToDrive(start.uploadUrl, file, (p) => set(i, { note: `Uploading… ${Math.round(p * 100)}%` }));
        await post("/api/my/complete", { fileId: start.fileId, driveFileId: saved.id });
        set(i, { state: "done", note: "Added" });
        router.refresh();
      } catch (e) {
        set(i, { state: "error", note: e.message });
      }
    }
    busy.current = false;
    setWorking(false);
  };

  const saveLink = async (e) => {
    e.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setError("");
    const data = new FormData(e.currentTarget);
    const res = await addMyLink({ url: data.get("url"), name: data.get("name"), folderId }).catch(() => ({ error: "Couldn't save it. Try again." }));
    busy.current = false;
    setWorking(false);
    if (res?.error) setError(res.error);
    else setLinking(false);
  };

  return (
    <div className="card p-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}>
      <div className="flex flex-wrap items-start gap-2">
        <button type="button" className="btn-primary" onClick={() => input.current?.click()} disabled={working}><Upload size={16} /> Upload files</button>
        <button type="button" className="btn-ghost" onClick={() => { setError(""); setLinking(!linking); }} aria-expanded={linking}><Link2 size={16} /> Save a link</button>
        {canNest && <NewFolder parentId={folderId} label="New folder" action={createMyFolder} placeholder={folderId ? "e.g. Chapter 4" : "e.g. Physics"} />}
        <input
          ref={input}
          type="file"
          multiple
          className="hidden"
          aria-label="Choose files to upload"
          onChange={(e) => {
            const picked = Array.from(e.target.files);
            e.target.value = "";
            upload(picked);
          }}
        />
      </div>
      {linking && (
        <form onSubmit={saveLink} className="mt-3 flex flex-wrap gap-2">
          <input name="url" type="url" required className="input sm:w-80" placeholder="https://…" aria-label="Link" autoFocus />
          <input name="name" className="input sm:w-56" maxLength={150} placeholder="Name (optional)" aria-label="Name" />
          <button className="btn-primary" disabled={working}>Save link</button>
          {error && <p className="w-full text-sm text-pen" role="alert">{error}</p>}
        </form>
      )}
      {items.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm" role="status" aria-live="polite">
          {items.map((it, i) => (
            <li key={i} className="flex items-center gap-2">
              {it.state === "done" ? <CheckCircle2 size={16} className="shrink-0 text-leaf" /> : it.state === "error" ? <XCircle size={16} className="shrink-0 text-pen" /> : <Loader2 size={16} className="shrink-0 animate-spin text-ink-soft" />}
              <span className="min-w-0 truncate">{it.name}</span>
              <span className={`shrink-0 ${it.state === "error" ? "text-pen" : "text-ink-soft"}`}>{it.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
