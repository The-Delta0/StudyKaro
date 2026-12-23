"use client";

import { MATERIAL_TYPES } from "@/lib/materials";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Link2, RotateCcw, RotateCw, Sparkles, Upload, X, XCircle } from "lucide-react";

/* ---------------------------------------------------------------------------
   Photo cleanup (runs in the browser, before upload)
   - auto-straighten: finds the angle where text lines are most horizontal
   - scan look: stretches contrast, whitens paper, slightly sharpens
   --------------------------------------------------------------------------- */

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = reject;
    img.src = url;
  });
}

// Projection-profile deskew on a small grey copy: the right angle gives the "spikiest" row histogram.
function detectSkew(img) {
  const w = 360;
  const h = Math.max(1, Math.round((img.height / img.width) * w));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let sum = 0;
  const grey = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    grey[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    sum += grey[i];
  }
  const threshold = (sum / (w * h)) * 0.72;
  const ink = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (grey[y * w + x] < threshold) ink.push(x - w / 2, y - h / 2);
  if (ink.length < 200) return 0;
  let best = 0;
  let bestScore = -1;
  const bins = h * 2;
  for (let deg = -12; deg <= 12; deg += 0.5) {
    const a = (deg * Math.PI) / 180;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const hist = new Float32Array(bins);
    for (let i = 0; i < ink.length; i += 2) {
      const ry = Math.round(ink[i] * sin + ink[i + 1] * cos + h);
      if (ry >= 0 && ry < bins) hist[ry]++;
    }
    let score = 0;
    for (let i = 1; i < bins; i++) score += (hist[i] - hist[i - 1]) ** 2;
    if (score > bestScore) {
      bestScore = score;
      best = deg;
    }
  }
  return best;
}

export async function cleanUpPhoto(file, { rotation, straighten, scan }) {
  const { img, url } = await loadImage(file);
  const skew = straighten ? detectSkew(img) : 0;
  const maxSide = 2400;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const sw = img.width * scale;
  const sh = img.height * scale;
  const quarter = Math.abs(rotation % 180) === 90;
  const outW = Math.round(quarter ? sh : sw);
  const outH = Math.round(quarter ? sw : sh);
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(((rotation + skew) * Math.PI) / 180);
  // Slight zoom hides the corners that straightening rotates in.
  const zoom = skew ? 1 + Math.abs(Math.sin((skew * Math.PI) / 180)) * 1.2 : 1;
  ctx.drawImage(img, (-sw / 2) * zoom, (-sh / 2) * zoom, sw * zoom, sh * zoom);
  URL.revokeObjectURL(url);

  if (scan) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const frame = ctx.getImageData(0, 0, outW, outH);
    const d = frame.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) hist[(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0]++;
    const pixels = d.length / 4;
    let lo = 0;
    let hi = 255;
    for (let acc = 0; lo < 255 && acc + hist[lo] < pixels * 0.01; lo++) acc += hist[lo];
    for (let acc = 0; hi > 0 && acc + hist[hi] < pixels * 0.08; hi--) acc += hist[hi];
    const range = Math.max(30, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      for (let k = 0; k < 3; k++) {
        let v = ((d[i + k] - lo) / range) * 255;
        v = v > 235 ? 255 : v; // paper → white
        d[i + k] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
    ctx.putImageData(frame, 0, 0);
    // Gentle sharpen: draw a slightly blurred copy with "difference"-free unsharp approximation.
    ctx.globalAlpha = 0.35;
    ctx.filter = "contrast(1.25)";
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = "none";
    ctx.globalAlpha = 1;
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return { file: new File([blob], name, { type: "image/jpeg" }), skew };
}

/* --------------------------------------------------------------------------- */

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.ppt,.pptx,.key,.odp,.xls,.xlsx,.txt,.mp4,.mov,.webm,.m4v";

function TypeSelect({ value, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-ink-soft">as</span>
      <select className="input min-h-[42px] w-auto py-0" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Material type">
        <option value="auto">Let AI decide</option>
        {MATERIAL_TYPES.map((t) => (
          <option key={t.key} value={t.key}>{t.one}</option>
        ))}
      </select>
    </label>
  );
}

export function uploadToDrive(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Unexpected response from Google Drive"));
        }
      } else reject(new Error(`Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(file);
  });
}

export default function UploadPanel({ folderId, defaultType = "auto" }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const [mode, setMode] = useState(null); // null | "file" | "link"
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [opts, setOpts] = useState({ rotation: 0, straighten: true, scan: true });
  const [description, setDescription] = useState("");
  const [link, setLink] = useState({ url: "", name: "" });
  const [state, setState] = useState({ phase: "idle", progress: 0, message: "" });
  const [materialType, setMaterialType] = useState(defaultType);
  useEffect(() => setMaterialType(defaultType), [defaultType]);
  const isImage = file && file.type.startsWith("image/") && file.type !== "image/heic";

  useEffect(() => {
    if (!isImage) return undefined;
    let cancelled = false;
    let url;
    cleanUpPhoto(file, opts).then(({ file: cleaned }) => {
      if (cancelled) return;
      url = URL.createObjectURL(cleaned);
      setPreview(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, opts, isImage]);

  const reset = () => {
    setMode(null);
    setFile(null);
    setPreview(null);
    setDescription("");
    setLink({ url: "", name: "" });
    setOpts({ rotation: 0, straighten: true, scan: true });
  };

  const finish = (json) => {
    const status = json.status;
    const message =
      status === "approved"
        ? "Added to the chapter."
        : status === "rejected"
          ? `Not added: ${json.reason || "this doesn't look like school material."}`
          : "Uploaded — an admin will check it before it appears for everyone.";
    setState({ phase: status, progress: 1, message });
    reset();
    router.refresh();
  };

  const submitFile = async () => {
    try {
      let toSend = file;
      if (isImage) {
        setState({ phase: "working", progress: 0, message: "Cleaning up photo…" });
        toSend = (await cleanUpPhoto(file, opts)).file;
      }
      setState({ phase: "working", progress: 0, message: "Starting upload…" });
      const start = await fetch("/api/upload/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId, name: toSend.name, mimeType: toSend.type || "application/octet-stream", size: toSend.size, description, materialType }),
      }).then((r) => r.json());
      if (start.error) throw new Error(start.error);
      const driveFile = await uploadToDrive(start.uploadUrl, toSend, (p) => setState({ phase: "working", progress: p, message: `Uploading… ${Math.round(p * 100)}%` }));
      setState({ phase: "working", progress: 1, message: "Reading it for search and the tutor…" });
      const done = await fetch("/api/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: start.fileId, driveFileId: driveFile.id, autoType: materialType === "auto" }),
      }).then((r) => r.json());
      if (done.error) throw new Error(done.error);
      finish(done);
    } catch (error) {
      setState({ phase: "error", progress: 0, message: error.message });
    }
  };

  const submitLink = async () => {
    try {
      setState({ phase: "working", progress: 1, message: "Checking the link…" });
      const done = await fetch("/api/upload/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId, url: link.url, name: link.name, description, materialType: materialType === "auto" ? null : materialType }),
      }).then((r) => r.json());
      if (done.error) throw new Error(done.error);
      finish(done);
    } catch (error) {
      setState({ phase: "error", progress: 0, message: error.message });
    }
  };

  const busy = state.phase === "working";
  const StatusIcon = { approved: CheckCircle2, pending: Clock, rejected: XCircle, error: XCircle }[state.phase];

  return (
    <div className="card p-4">
      {!mode && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Upload size={16} /> Upload material
          </button>
          <button type="button" className="btn-ghost" onClick={() => setMode("link")} disabled={busy}>
            <Link2 size={16} /> Add a video or link
          </button>
          <TypeSelect value={materialType} onChange={setMaterialType} />
          <span className="text-xs text-ink-soft">PDFs, photos, docs, slides, videos · YouTube, Vimeo and Sketchfab 3D links play inside the lesson</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (picked) {
                setFile(picked);
                setMode("file");
                setState({ phase: "idle", progress: 0, message: "" });
              }
            }}
          />
        </div>
      )}

      {mode === "file" && file && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <button type="button" onClick={reset} className="rounded-md p-1.5 text-ink-soft hover:bg-ink/5" aria-label="Cancel upload">
              <X size={16} />
            </button>
          </div>
          {isImage && (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <div className="flex max-h-80 items-center justify-center overflow-hidden rounded-md bg-ink/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {preview ? <img src={preview} alt="Cleaned-up preview" className="max-h-80 w-auto object-contain" /> : <span className="p-10 text-sm text-ink-soft">Preparing preview…</span>}
              </div>
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-1.5 font-medium"><Sparkles size={15} className="text-ballpoint" /> Photo cleanup</p>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={opts.straighten} onChange={(e) => setOpts({ ...opts, straighten: e.target.checked })} /> Auto-straighten
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={opts.scan} onChange={(e) => setOpts({ ...opts, scan: e.target.checked })} /> Scan look (sharper, whiter paper)
                </label>
                <div className="flex gap-2 pt-1">
                  <button type="button" className="btn-ghost px-3" onClick={() => setOpts({ ...opts, rotation: (opts.rotation + 270) % 360 })} aria-label="Rotate left"><RotateCcw size={16} /></button>
                  <button type="button" className="btn-ghost px-3" onClick={() => setOpts({ ...opts, rotation: (opts.rotation + 90) % 360 })} aria-label="Rotate right"><RotateCw size={16} /></button>
                </div>
              </div>
            </div>
          )}
          <input className="input" placeholder="Short description (optional) — e.g. Summary of the poem with key themes" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
          <div className="flex flex-wrap items-center gap-3"><TypeSelect value={materialType} onChange={setMaterialType} /></div>
          <button type="button" className="btn-primary" onClick={submitFile} disabled={busy}>
            <Upload size={16} /> Upload
          </button>
        </div>
      )}

      {mode === "link" && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submitLink();
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <input className="input" type="url" required placeholder="https://… YouTube lesson, Sketchfab 3D model, textbook PDF" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
            <input className="input" placeholder="Title — e.g. Photosynthesis explained (video)" value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} maxLength={150} />
          </div>
          <input className="input" placeholder="Short description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
          <div className="flex flex-wrap items-center gap-2">
            <TypeSelect value={materialType} onChange={setMaterialType} />
            <button className="btn-primary" disabled={busy}><Link2 size={16} /> Add link</button>
            <button type="button" className="btn-ghost" onClick={reset}>Cancel</button>
          </div>
        </form>
      )}

      {state.phase !== "idle" && (
        <div className="mt-3" role="status" aria-live="polite">
          {busy && (
            <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-ink/5">
              <div className="h-full rounded-full bg-ink/80 transition-all" style={{ width: `${Math.max(6, state.progress * 100)}%` }} />
            </div>
          )}
          <p className={`flex items-start gap-2 text-sm ${state.phase === "approved" ? "text-emerald-600" : state.phase === "rejected" || state.phase === "error" ? "text-red-600" : "text-ink-soft "}`}>
            {StatusIcon && <StatusIcon size={16} className="mt-0.5 shrink-0" />} {state.message}
          </p>
        </div>
      )}
    </div>
  );
}
