import Link from "next/link";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import GoogleButton from "@/app/login/GoogleButton";

const STEPS = [
  ["Sign in", "Use your Google account. There is no new password to remember."],
  ["Pick your class", "Or add your textbook and tick the chapters you are studying this year."],
  ["Study", "Read notes, watch lessons, try quizzes and see what is left to do."],
];

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-5">
      <header className="flex h-20 items-center justify-between">
        <Logo />
        <ThemeToggle />
      </header>
      <main>
        <section className="grid gap-10 py-10 md:grid-cols-[1.15fr_1fr] md:items-center md:py-20">
          <div>
            <h1 className="text-4xl leading-tight sm:text-5xl">Your class notes, all in one place.</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              Find the notes for any subject and chapter, practise with quizzes, and keep track of what you have finished.
            </p>
            <div className="mt-8 max-w-xs">
              <GoogleButton next="/" />
            </div>
            <a href="#how" className="mt-4 inline-block text-sm font-semibold underline">How it works</a>
          </div>
          <div className="card p-5" aria-hidden="true">
            <p className="text-sm text-ink-soft">Example: Science</p>
            {[["Matter in our surroundings", 100], ["The fundamental unit of life", 60], ["Motion", 20]].map(([name, pct]) => (
              <div key={name} className="mt-4">
                <div className="flex justify-between gap-3 text-sm"><span>{name}</span><span className="text-ink-soft">{pct}%</span></div>
                <div className="mt-1.5 h-2 rounded-full bg-ink/10"><div className="h-2 rounded-full bg-leaf" style={{ width: `${pct}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        <section id="how" className="border-t border-line py-12">
          <h2 className="text-2xl">How it works</h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title}>
                <p className="font-display text-lg">{i + 1}. {title}</p>
                <p className="mt-2 leading-relaxed text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="border-t border-line py-6 text-sm text-ink-soft"><Link href="/privacy" className="underline">Privacy policy</Link></footer>
    </div>
  );
}
