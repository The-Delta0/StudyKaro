/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Figtree Variable'", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["'Young Serif'", "Georgia", "serif"],
        hand: ["Caveat", "'Comic Sans MS'", "cursive"],
        mono: ["'IBM Plex Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        paper: v("paper"),
        card: v("card"),
        ink: { DEFAULT: v("ink"), soft: v("ink-soft") },
        line: v("line"),
        pen: v("pen"),
        hi: v("hi"),
        ballpoint: v("ballpoint"),
        sticky: v("sticky"),
        leaf: v("leaf"),
      },
    },
  },
  plugins: [],
};
