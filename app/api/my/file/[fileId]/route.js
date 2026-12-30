import { getUser } from "@/lib/auth";
import { openFile } from "@/lib/drive";
import { canShow, myFile } from "@/lib/mine";

export const maxDuration = 60;

// Sends a private file to its owner, and to nobody else.
export async function GET(request, { params }) {
  const { fileId } = await params;
  const user = await getUser();
  if (!user || (user.banned && !user.isAdmin)) return new Response("Please sign in again.", { status: 401 });
  const file = await myFile(user.id, fileId);
  if (!file?.drive_file_id) return new Response("File not found.", { status: 404 });

  let res;
  try {
    res = await openFile(file.drive_file_id, request.headers.get("range"));
  } catch (error) {
    console.error("my files: open", error);
    return new Response("Couldn't open that file. Try again in a minute.", { status: 502 });
  }
  const show = canShow(file.mime_type) && !new URL(request.url).searchParams.has("download");
  const headers = new Headers({
    "Content-Type": !show ? "application/octet-stream" : file.mime_type === "text/plain" ? "text/plain; charset=utf-8" : file.mime_type,
    "Content-Disposition": `${show ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
  });
  for (const h of ["content-length", "content-range"]) if (res.headers.get(h)) headers.set(h, res.headers.get(h));
  return new Response(res.body, { status: res.status, headers });
}
