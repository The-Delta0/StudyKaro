"use client";
import { useRef, useState } from "react";
import { FolderPlus } from "lucide-react";
import { createFolder } from "@/app/actions";

export default function NewFolder({ spaceId, parentId, label = "New folder", kind = "chapter", placeholder }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef(null);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost">
        <FolderPlus size={16} /> {label}
      </button>
    );
  return (
    <form
      ref={formRef}
      action={async (fd) => {
        await createFolder(fd);
        formRef.current?.reset();
        setOpen(false);
      }}
      className="flex gap-2"
    >
      <input type="hidden" name="spaceId" value={spaceId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <input type="hidden" name="kind" value={kind} />
      <input name="name" className="input w-56" placeholder={placeholder || (parentId ? (kind === "section" ? "e.g. Term 2" : "e.g. Chapter 4 – Light") : "e.g. Physics")} autoFocus required maxLength={80} />
      <button className="btn-primary">Create</button>
      <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}
