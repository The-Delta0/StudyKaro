"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteMyFile, deleteMyFolder, editMyFile, editMyFolder } from "@/app/my-actions";

// Rename, move or delete one of your own files or folders.
export default function MyEdit({ type, id, name, parentId, places, after }) {
  const router = useRouter();
  const [title, setTitle] = useState(name);
  const [to, setTo] = useState(parentId || "");
  const [sure, setSure] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const folder = type === "folder";

  const run = (action, done) =>
    start(async () => {
      setMessage("");
      const res = await action();
      if (res?.error) return setMessage(res.error);
      done?.();
    });

  return (
    <div className="space-y-3 text-sm">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => (folder ? editMyFolder : editMyFile)({ id, name: title, to }), () => setMessage("Saved."));
        }}
      >
        <label className="w-full sm:w-64">Name<input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={folder ? 80 : 150} required /></label>
        <label className="w-full sm:w-64">
          Keep it in
          <select className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">My files (top level)</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}
          </select>
        </label>
        <button className="btn-primary" disabled={pending}>Save</button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        {sure ? (
          <>
            <span>{folder ? "Delete this folder and everything in it?" : "Delete this for good?"}</span>
            <button type="button" className="btn-danger" disabled={pending} onClick={() => run(() => (folder ? deleteMyFolder(id) : deleteMyFile(id)), () => (after ? router.push(after) : router.refresh()))}>Yes, delete</button>
            <button type="button" className="btn-ghost" disabled={pending} onClick={() => setSure(false)}>Keep it</button>
          </>
        ) : (
          <button type="button" className="btn-danger" onClick={() => setSure(true)}><Trash2 size={16} /> Delete</button>
        )}
        {message && <span role="status" className={message === "Saved." ? "text-leaf" : "text-pen"}>{message}</span>}
      </div>
    </div>
  );
}
