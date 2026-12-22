import Link from "next/link";
import { Star } from "lucide-react";

// Real folders come in a few colours. Each subject keeps the same one every time.
const FOLDERS = [
  { light: ["#ecd29a", "#d4b26c"], dark: ["#4a3d24", "#5e4d2e"] }, // manila
  { light: ["#c9dcc0", "#a6c19a"], dark: ["#2c3a28", "#3b4d36"] }, // sage
  { light: ["#c7d9ea", "#9fbcd8"], dark: ["#26323f", "#344456"] }, // sky
  { light: ["#efc6bd", "#dc9f92"], dark: ["#432a25", "#58372f"] }, // clay
  { light: ["#d9cde8", "#bba8d4"], dark: ["#332c40", "#443a55"] }, // lilac
];
const pick = (name = "") => {
  let h = 5381;
  for (const ch of name.toLowerCase()) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return FOLDERS[h % FOLDERS.length];
};

export default function FolderCard({ href, name, meta, favourite }) {
  const f = pick(name);
  return (
    <Link
      href={href}
      className="folder group mt-3"
      style={{ "--folder-bg": f.light[0], "--folder-edge": f.light[1], "--folder-bg-dark": f.dark[0], "--folder-edge-dark": f.dark[1] }}
      data-folder
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate font-display text-[17px] leading-snug text-[#2b2618] dark:text-ink">{name}</span>
          {meta && <span className="meta mt-0.5 block text-[#2b2618]/60 dark:text-ink-soft">{meta}</span>}
        </span>
        {favourite && <Star size={15} className="mt-1 shrink-0 fill-pen text-pen" aria-label="Favourite" />}
      </span>
    </Link>
  );
}
