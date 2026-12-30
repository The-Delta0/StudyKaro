"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BarChart3, LogOut, UserRound } from "lucide-react";
import { applyLook } from "./applyLook";

const item = "flex w-full items-center gap-2.5 rounded px-3 py-2.5 text-left text-sm hover:bg-ink/5";

export default function ProfileMenu({ name, email, avatar, saved }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);
  // On a new device, pick up the look saved to the account.
  useEffect(() => {
    if (saved && !document.cookie.includes("sk-look=")) applyLook(saved);
  }, [saved]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Your account" className="ml-1 flex rounded-full p-0.5 ring-1 ring-line hover:ring-ink/40">
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hi font-display text-sm text-[#211f1b]">{(name || email)[0].toUpperCase()}</span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 top-12 z-40 w-60 p-1.5 shadow-lg">
          <div className="border-b border-line px-3 py-2">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-ink-soft">{email}</p>
          </div>
          <Link href="/profile" className={item}><UserRound size={16} /> Profile</Link>
          <Link href="/progress" className={item}><BarChart3 size={16} /> Progress</Link>
          <form action="/auth/signout" method="post">
            <button className={`${item} text-pen`}><LogOut size={16} /> Log out</button>
          </form>
        </div>
      )}
    </div>
  );
}
