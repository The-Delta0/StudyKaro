import Link from "next/link";
import { Library, LayoutDashboard, Search } from "lucide-react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function Header({ user }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" aria-label="StudyKaro home" className="shrink-0">
          <Logo />
        </Link>
        {user && (
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <Link href="/" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"><LayoutDashboard size={15} /> Dashboard</Link>
            <Link href="/classes" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"><Library size={15} /> All classes</Link>
          </nav>
        )}
        {user && (
          <form action="/search" className="ml-auto hidden flex-1 sm:block sm:max-w-xs">
            <label className="relative block">
              <span className="sr-only">Search notes</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input name="q" className="input pl-9" placeholder="Search lessons, notes, videos…" />
            </label>
          </form>
        )}
        <div className={`flex items-center gap-1 ${user ? "" : "ml-auto"}`}>
          {user && (
            <Link href="/classes" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 md:hidden" aria-label="All classes">
              <Library size={18} />
            </Link>
          )}
          {user && (
            <Link href="/search" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 sm:hidden" aria-label="Search">
              <Search size={18} />
            </Link>
          )}
          {user?.isTeacher && !user?.isAdmin && (
            <span className="hidden rounded-md px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-leaf sm:inline">Teacher</span>
          )}
          {user?.isAdmin && (
            <Link href="/admin" className="rounded-md px-3 py-2 font-mono text-xs uppercase tracking-wider text-ink-soft hover:bg-ink/5 hover:text-ink">
              Admin
            </Link>
          )}
          <ThemeToggle />
          {user && (
            <form action="/auth/signout" method="post">
              <button className="ml-1 rounded-full p-0.5 ring-1 ring-line hover:ring-ink/40" title={`Signed in as ${user.email} — click to sign out`} aria-label="Sign out">
                {user.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hi font-display text-sm text-[#211f1b]">{(user.name || user.email)[0].toUpperCase()}</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
