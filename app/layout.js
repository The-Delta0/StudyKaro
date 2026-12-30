import "@fontsource-variable/figtree";
import "@fontsource/young-serif";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";
import { cookies } from "next/headers";
import { COOKIE, DEFAULTS, decodeSettings } from "@/lib/settings";

export const metadata = {
  title: "StudyKaro",
  description: "Every class from KG to Class 12: notes, PDFs, video lessons, worksheets, practice quizzes and tests, organised by class, subject and chapter.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4efe4" }, { media: "(prefers-color-scheme: dark)", color: "#161410" }] };

// "Match my device" can only be worked out in the browser; do it before first paint so there's no flash.
const themeScript = `try{var d=document.documentElement;if(d.dataset.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)d.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }) {
  const look = decodeSettings((await cookies()).get(COOKIE)?.value) || DEFAULTS;
  const data = Object.fromEntries(Object.entries(look).map(([k, v]) => [`data-${k}`, v]));
  return (
    <html lang="en" className={look.theme === "dark" ? "dark" : ""} {...data} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
