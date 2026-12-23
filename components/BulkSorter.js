"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CheckCircle2, Clock, FolderInput, HelpCircle, Loader2, Upload, XCircle } from "lucide-react";
import { cleanUpPhoto, uploadToDrive } from "@/components/UploadPanel";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt";
const AT_ONCE = 2;

export default function BulkSorter({ spaceId, folders }) {
  const inputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [dragging, setDragging] = useState(false);
  const pathOf = (id) => folders.find((f) => f.id === id)?.path || "";

  const update = (key, patch) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  function showResult(key, fileId, done) {
    if (done.status === "rejected") return update(key, { state: "rejected", note: done.reason || "This doesn't look like school material." });
    const review = done.status === "pending";
    if (done.filed) return update(key, { state: "filed", fileId, folderId: done.suggestion.id, review });
    update(key, {
      state: "ask",
      fileId,
      review,
      aiDown: Boolean(done.aiDown),
      choice: done.suggestion?.id || "",
      note: done.aiDown ? "The AI is busy right now. Ask it again, or pick a folder yourself:" : done.suggestion ? "Not 100% sure — is this right?" : "Couldn't tell where this goes. Pick a folder:",
    });
  }

  const askAgain = async (item) => {
    update(item.key, { state: "working", note: "Asking the AI again…", progress: 1 });
    try {
      const done = await fetch("/api/upload/recheck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: item.fileId }),
      }).then((r) => r.json());
      if (done.error) throw new Error(done.error);
      showResult(item.key, item.fileId, done);
    } catch (error) {
      update(item.key, { state: "ask", note: error.message });
    }
  };

  async function processOne(item) {
    const { key } = item;
    try {
      let file = item.file;
      if (file.type.startsWith("image/") && file.type !== "image/heic") {
        update(key, { state: "working", note: "Cleaning up photo…" });
        file = (await cleanUpPhoto(file, { rotation: 0, straighten: true, scan: true })).file;
      }
      update(key, { state: "working", note: "Uploading…" });
      const start = await fetch("/api/upload/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spaceId, organize: true, name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }),
      }).then((r) => r.json());
      if (start.error) throw new Error(start.error);
      const driveFile = await uploadToDrive(start.uploadUrl, file, (p) => update(key, { progress: p, note: `Uploading… ${Math.round(p * 100)}%` }));
      update(key, { note: "Reading it and finding the right chapter…", progress: 1 });
      const done = await fetch("/api/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: start.fileId, driveFileId: driveFile.id, autoType: true }),
      }).then((r) => r.json());
      if (done.error) throw new Error(done.error);

      showResult(key, start.fileId, done);
    } catch (error) {
      update(key, { state: "error", note: error.message });
    }
  }

  async function run(newItems) {
    const queue = [...newItems];
    // The first file goes alone: it may need to set up the grade's Drive and Unsorted folders.
    if (queue.length) await processOne(queue.shift());
    const worker = async () => {
      while (queue.length) await processOne(queue.shift());
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  const add = (fileList) => {
    const picked = Array.from(fileList || []).slice(0, 40);
    if (!picked.length) return;
    const fresh = picked.map((file, i) => ({ key: `${Date.now()}-${i}-${file.name}`, file, state: "queued", note: "Waiting…", progress: 0 }));
    setItems((list) => [...fresh, ...list]);
    run(fresh);
  };

  const fileIt = async (item, folderId) => {
    update(item.key, { state: "working", note: "Moving…" });
    const res = await fetch("/api/upload/move", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId: item.fileId, folderId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return update(item.key, { state: "ask", note: json.error || "Couldn't move it — try again." });
    update(item.key, { state: "filed", folderId });
  };

  const counts = items.reduce((c, it) => ({ ...c, [it.state]: (c[it.state] || 0) + 1 }), {});
  const busy = items.some((it) => it.state === "queued" || it.state === "working");

  return (
    <div className="space-y-4">
      <div
        className={`card flex flex-col items-center gap-3 border-2 border-dashed p-8 text-center transition ${dragging ? "border-pen bg-pen/5" : "border-line"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
      >
        <FolderInput size={28} className="text-ballpoint" />
        <p className="font-hand text-2xl">Drop everything your teachers gave you</p>
        <p className="meta">Worksheets, notes, slides, photos of the board · up to 40 at a time · each one is checked and filed</p>
        <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()}>
          <Upload size={16} /> Choose files
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <p className="meta" role="status" aria-live="polite">
          {busy ? "Working… you can keep this tab open and carry on." : "All done."} {counts.filed ? `${counts.filed} filed` : ""}
          {counts.ask ? ` · ${counts.ask} need you` : ""}
          {counts.rejected ? ` · ${counts.rejected} not added` : ""}
          {counts.error ? ` · ${counts.error} failed` : ""}
        </p>
      )}

      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.key} className="card p-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 shrink-0">
                {it.state === "filed" && <CheckCircle2 size={18} className="text-emerald-600" />}
                {it.state === "ask" && <HelpCircle size={18} className="text-ballpoint" />}
                {(it.state === "rejected" || it.state === "error") && <XCircle size={18} className="text-red-600" />}
                {(it.state === "working" || it.state === "queued") && <Loader2 size={18} className="animate-spin text-ink-soft" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{it.file.name}</p>
                {it.state === "filed" ? (
                  <p className="text-sm text-ink-soft">
                    {it.folderId ? (
                      <>→ <Link href={`/c/${spaceId}/f/${it.folderId}`} className="text-ballpoint underline">{pathOf(it.folderId)}</Link></>
                    ) : (
                      "Left in Unsorted"
                    )}
                    {it.review && <span className="ml-2 inline-flex items-center gap-1"><Clock size={13} /> waiting for admin check</span>}
                  </p>
                ) : (
                  <p className={`text-sm ${it.state === "rejected" || it.state === "error" ? "text-red-600" : "text-ink-soft"}`}>{it.note}</p>
                )}
                {it.state === "working" && it.progress > 0 && it.progress < 1 && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink/5">
                    <div className="h-full rounded-full bg-ink/70" style={{ width: `${it.progress * 100}%` }} />
                  </div>
                )}
                {it.state === "ask" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <select className="input h-9 max-w-full flex-1 py-1 text-sm sm:max-w-md" value={it.choice} onChange={(e) => update(it.key, { choice: e.target.value })} aria-label={`Folder for ${it.file.name}`}>
                      <option value="">Choose a folder…</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>{f.path}</option>
                      ))}
                    </select>
                    <button type="button" className="btn-primary h-9 py-1" disabled={!it.choice} onClick={() => fileIt(it, it.choice)}>File it</button>
                    {it.aiDown && <button type="button" className="btn-ghost h-9 py-1" onClick={() => askAgain(it)}>Ask the AI again</button>}
                    <button type="button" className="btn-ghost h-9 py-1" onClick={() => update(it.key, { state: "filed", folderId: null, note: "" })}>Leave in Unsorted</button>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
