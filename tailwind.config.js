/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-head)"],
        hand: ["var(--font-body)"],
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
