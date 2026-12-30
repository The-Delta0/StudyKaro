// Appearance choices, shared by server and browser.
export const OPTIONS = {
  theme: { label: "Colours", values: [["system", "Match my device"], ["light", "Light"], ["dark", "Dark"], ["contrast", "High contrast"]] },
  font: { label: "Font", values: [["default", "Standard"], ["serif", "Book style"], ["readable", "Easy to read"]] },
  size: { label: "Text size", values: [["s", "Small"], ["m", "Normal"], ["l", "Large"], ["xl", "Extra large"]] },
  spacing: { label: "Spacing", values: [["normal", "Normal"], ["wide", "Wider lines and letters"]] },
  motion: { label: "Movement", values: [["normal", "Normal"], ["reduced", "Less movement"]] },
};
export const DEFAULTS = { theme: "system", font: "default", size: "m", spacing: "normal", motion: "normal" };
export const COOKIE = "sk-look";

// Anything unknown falls back to the default, so stored values can't inject markup.
export function cleanSettings(input) {
  const out = { ...DEFAULTS };
  for (const [key, { values }] of Object.entries(OPTIONS)) {
    if (values.some(([v]) => v === input?.[key])) out[key] = input[key];
  }
  return out;
}
export const encodeSettings = (s) => Object.keys(DEFAULTS).map((k) => s[k]).join(".");
export function decodeSettings(text) {
  if (!text) return null;
  const parts = String(text).split(".");
  return cleanSettings(Object.fromEntries(Object.keys(DEFAULTS).map((k, i) => [k, parts[i]])));
}
