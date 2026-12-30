// A tiny paper page with a folded corner and a typed label, instead of a stock icon tile.
const LABELS = { pdf: ["PDF", "rgb(var(--pen))"], image: ["IMG", "#b7791f"], doc: ["DOC", "rgb(var(--ballpoint))"], video: ["VID", "#7c3aed"], slides: ["PPT", "#ea580c"], link: ["URL", "rgb(var(--leaf))"], other: ["FILE", "rgb(var(--ink-soft))"] };

export default function FileIcon({ kind = "other", size = 40 }) {
  const [label, color] = LABELS[kind] || LABELS.other;
  return (
    <svg width={size * 0.82} height={size} viewBox="0 0 33 40" className="shrink-0" aria-hidden="true">
      <path d="M2 1.5h20l9.5 9.5v27.5H2z" fill="rgb(var(--card))" stroke="rgb(var(--ink) / 0.35)" strokeWidth="1.2" />
      <path d="M22 1.5V11h9.5" fill="rgb(var(--paper))" stroke="rgb(var(--ink) / 0.35)" strokeWidth="1.2" />
      <path d="M6 19h16M6 23h20M6 27h12" stroke="rgb(var(--ink) / 0.15)" strokeWidth="1.4" />
      <text x="16.5" y="35.5" textAnchor="middle" fontSize="7.5" fontWeight="600" fontFamily="'IBM Plex Mono', monospace" fill={color} letterSpacing="0.5">{label}</text>
    </svg>
  );
}
