import Link from "next/link";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata = { title: "Privacy policy · StudyKaro" };

const SECTIONS = [
  ["What StudyKaro is", "StudyKaro is a small, private website where classmates share study notes and material. It is run by a student for their own class and is not a company or a commercial service."],
  ["What we collect", "When you sign in with Google we receive your name, email address and profile picture. We store the files, links, comments, upvotes and requests you add, plus which files you open and which folders you favourite, so the app can show them back to you."],
  ["How files are stored", "Class material is saved in a Google Drive folder that belongs to StudyKaro's admin, and are shared as \u201canyone with the link\u201d so the in-app viewer can display them. Links are long and random but anyone who has one can open that file, so never add anything private or personal to a class. Files you put in My files are kept in the same Google Drive but are not shared by link: StudyKaro only opens them for you when you are signed in."],
  ["AI checking", "Each class upload is sent to Google's Gemini AI to check that it is school material and to read text for search. My files are not sent to the AI. If you add a textbook on the Progress page, the book stays on your device; only the words from its first pages may be sent to Gemini to list the chapters. Gemini's handling of that data is covered by Google's own terms."],
  ["Who can see your information", "Only members of your class can see what you upload and your name next to it. The admin can see all class uploads, members and activity so they can keep the space safe. My files do not appear to classmates, teachers or on the admin pages, though the admin owns the Google Drive they are stored in. We never sell your data or show ads."],
  ["Google user data", "StudyKaro only uses your Google account to sign you in, and the admin's Drive only through the \u201cdrive.file\u201d permission, which can see files StudyKaro itself created and nothing else. Our use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements."],
  ["Deleting your data", "You can delete your own uploads and comments at any time. To have your account and everything you added removed, ask the admin and it will be deleted."],
  ["Contact", "Questions about this policy: zthalikulam@gmail.com"],
];

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="StudyKaro home"><Logo /></Link>
        <ThemeToggle />
      </div>
      <h1 className="mt-10 text-4xl">Privacy policy</h1>
      <p className="meta mt-2">Last updated 30 December 2026</p>
      <div className="mt-8 space-y-7">
        {SECTIONS.map(([title, body]) => (
          <section key={title}>
            <h2 className="text-xl">{title}</h2>
            <p className="mt-2 leading-relaxed text-ink-soft">{body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
