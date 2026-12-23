import { ClipboardList, FileText, GraduationCap, NotebookPen, PlayCircle, Presentation, Target } from "lucide-react";
import { TYPE } from "@/lib/materials";

const ICONS = { notes: NotebookPen, pdf: FileText, video: PlayCircle, slides: Presentation, worksheet: ClipboardList, practice: Target, test: GraduationCap };

// A small coloured tile for a material type.
export default function MaterialIcon({ type = "notes", size = 40 }) {
  const Icon = ICONS[type] || NotebookPen;
  const color = TYPE[type]?.color || "#6e675a";
  return (
    <span className="flex shrink-0 items-center justify-center rounded-md" style={{ width: size, height: size, background: `${color}1f`, color }} aria-hidden="true">
      <Icon size={Math.round(size * 0.5)} />
    </span>
  );
}
export { ICONS };
