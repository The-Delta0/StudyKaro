// Progress as a ring (for headers) or a thin bar (for lists).
export function ProgressRing({ pct = 0, size = 56, label = true }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={`${pct}% complete`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--ink) / 0.1)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={pct >= 100 ? "rgb(var(--leaf))" : "rgb(var(--ballpoint))"} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} />
      </svg>
      {label && <span className="absolute font-mono text-[0.75rem] font-semibold">{pct}%</span>}
    </span>
  );
}

export function ProgressBar({ pct = 0, className = "" }) {
  return (
    <span className={`block h-1.5 overflow-hidden rounded-full bg-ink/10 ${className}`} role="img" aria-label={`${pct}% complete`}>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: pct >= 100 ? "rgb(var(--leaf))" : "rgb(var(--ballpoint))" }} />
    </span>
  );
}
