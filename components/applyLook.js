import { COOKIE, encodeSettings } from "@/lib/settings";

// Applies the choices straight away and remembers them on this device.
export function applyLook(look) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(look)) root.dataset[k] = v;
  const dark = look.theme === "dark" || (look.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  document.cookie = `${COOKIE}=${encodeSettings(look)}; path=/; max-age=31536000; samesite=lax`;
}
