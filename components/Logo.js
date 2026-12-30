export default function Logo({ size = "md" }) {
  const big = size === "lg";
  return (
    <span className="relative inline-flex items-baseline">
      <span className={`font-display tracking-tight ${big ? "text-4xl" : "text-[1.375rem]"}`}>
        study<span className="text-pen">karo</span>
      </span>
      {/* hand-drawn underline */}
      <svg className="pointer-events-none absolute -bottom-1.5 left-0 w-full" height="8" viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 5.5 C 22 2.5, 40 6.5, 62 4 S 100 2.5, 118 5" fill="none" stroke="rgb(var(--hi))" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
