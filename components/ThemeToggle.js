"use client";
import { DEFAULTS, decodeSettings } from "@/lib/settings";
import { applyLook } from "./applyLook";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    const match = document.cookie.match(/sk-look=([^;]+)/);
    applyLook({ ...(decodeSettings(match?.[1]) || DEFAULTS), theme: dark ? "dark" : "light" });
  };
  return (
    <button type="button" onClick={toggle} className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 hover:text-ink" aria-label="Switch between light and dark mode" title="Lights on / lights off">
      <Sun size={18} className="hidden dark:block" />
      <Moon size={18} className="dark:hidden" />
    </button>
  );
}
