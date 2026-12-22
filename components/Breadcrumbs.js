import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-ink-soft">
      {items.map((item, i) => (
        <span key={item.href || i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={14} className="text-ink dark:text-ink-soft" />}
          {item.href && i < items.length - 1 ? (
            <Link href={item.href} className="hover:text-ink">{item.label}</Link>
          ) : (
            <span className="text-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
