import Link from "next/link";
import { FolderHeart, Library, LayoutDashboard, Search } from "lucide-react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import ProfileMenu from "./ProfileMenu";
import { cleanSettings } from "@/lib/settings";

export default function Header({ user }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
        <Link href="/" aria-label="StudyKaro home" className="shrink-0">
          <Logo />
        </Link>
        {user && (
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <Link href="/" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"><LayoutDashboard size={15} /> Dashboard</Link>
            <Link href="/classes" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"><Library size={15} /> All classes</Link>
            <Link href="/my" className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-ink/5 hover:text-ink"><FolderHeart size={15} /> My files</Link>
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
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1 sm:ml-0">
          {user && (
            <Link href="/classes" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 md:hidden" aria-label="All classes">
              <Library size={18} />
            </Link>
          )}
          {user && (
            <Link href="/my" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 md:hidden" aria-label="My files">
              <FolderHeart size={18} />
            </Link>
          )}
          {user && (
            <Link href="/search" className="flex h-10 w-10 items-center justify-center rounded-md text-ink-soft hover:bg-ink/5 sm:hidden" aria-label="Search">
              <Search size={18} />
            </Link>
          )}
          {user?.isTeacher && !user?.isAdmin && (
            <span className="hidden rounded-md px-2 py-1 font-mono text-[0.6875rem] uppercase tracking-wider text-leaf sm:inline">Teacher</span>
          )}
          {user?.isAdmin && (
            <Link href="/admin" className="rounded-md px-3 py-2 font-mono text-xs uppercase tracking-wider text-ink-soft hover:bg-ink/5 hover:text-ink">
              Admin
            </Link>
          )}
          <span className={user ? "hidden sm:block" : ""}><ThemeToggle /></span>
          {user && <ProfileMenu name={user.name} email={user.email} avatar={user.avatar_url} saved={user.settings?.theme ? cleanSettings(user.settings) : null} />}
        </div>
      </div>
    </header>
  );
}
