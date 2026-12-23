import Link from "next/link";
import FileIcon from "./FileIcon";
import MaterialIcon from "./MaterialIcon";
import { TYPE } from "@/lib/materials";
import StatusChip from "./StatusChip";
import { formatBytes, timeAgo } from "@/lib/data";

export default function FileRow({ file, showPath, best }) {
  return (
    <Link href={`/file/${file.id}`} className="group flex items-center gap-3 px-3 py-3 hover:bg-hi/15">
      {file.material_type ? <MaterialIcon type={file.material_type} /> : <FileIcon kind={file.kind} />}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium group-hover:underline">{file.name}</span>
          {best && <span className="font-hand text-lg leading-none text-pen">★ best notes</span>}
          {file.status !== "approved" && <StatusChip status={file.status} />}
        </span>
        <span className="meta block truncate">
          {file.material_type ? `${TYPE[file.material_type]?.one} · ` : ""}
          {showPath ? `${showPath} · ` : ""}
          {file.profiles?.name ? `${file.profiles.name.split(" ")[0]} · ` : ""}
          {timeAgo(file.created_at)}
          {file.kind !== "link" && file.size_bytes ? ` · ${formatBytes(file.size_bytes)}` : ""}
        </span>
      </span>

    </Link>
  );
}
