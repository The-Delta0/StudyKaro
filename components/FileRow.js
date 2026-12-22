import Link from "next/link";
import FileIcon from "./FileIcon";
import StatusChip from "./StatusChip";
import { formatBytes, timeAgo } from "@/lib/data";

export default function FileRow({ file, showPath, best }) {
  return (
    <Link href={`/file/${file.id}`} className="group flex items-center gap-3 px-3 py-3 hover:bg-hi/15">
      <FileIcon kind={file.kind} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium group-hover:underline">{file.name}</span>
          {best && <span className="font-hand text-lg leading-none text-pen">★ best notes</span>}
          {file.status !== "approved" && <StatusChip status={file.status} />}
        </span>
        <span className="meta block truncate">
          {showPath ? `${showPath} · ` : ""}
          {file.profiles?.name ? `${file.profiles.name.split(" ")[0]} · ` : ""}
          {timeAgo(file.created_at)}
          {file.kind !== "link" && file.size_bytes ? ` · ${formatBytes(file.size_bytes)}` : ""}
        </span>
      </span>
      <span className="flex min-w-[2.5rem] flex-col items-center rounded border border-line px-1.5 py-0.5 leading-tight" aria-label={`${file.votes} upvotes`}>
        <span className="text-[10px] text-ink-soft">▲</span>
        <span className="font-mono text-xs">{file.votes}</span>
      </span>
    </Link>
  );
}
