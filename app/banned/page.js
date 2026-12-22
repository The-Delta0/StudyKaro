import Logo from "@/components/Logo";

export default function Banned() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 text-center">
      <div className="card max-w-sm p-8">
        <Logo />
        <h1 className="mt-6 text-2xl">Your access has been paused</h1>
        <p className="mt-2 text-sm text-ink-soft">An admin has removed your access to StudyKaro. If you think this is a mistake, talk to the person who invited you.</p>
        <form action="/auth/signout" method="post" className="mt-6">
          <button className="btn-ghost w-full">Sign out</button>
        </form>
      </div>
    </main>
  );
}
