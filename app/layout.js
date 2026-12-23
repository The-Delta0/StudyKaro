import "@fontsource-variable/figtree";
import "@fontsource/young-serif";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";

export const metadata = {
  title: "StudyKaro",
  description: "Every class from KG to Class 12: notes, PDFs, video lessons, worksheets, practice quizzes and tests, organised by class, subject and chapter.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4efe4" }, { media: "(prefers-color-scheme: dark)", color: "#161410" }] };

// Sets the theme before first paint so there's no light/dark flash.
const themeScript = `try{var t=localStorage.getItem('sk-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
