import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import Logo from "@/components/Logo";

export default async function Banned() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.isAdmin || !user.banned) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center px-4 text-center">
      <div className="card max-w-sm p-8">
        <Logo />
        <h1 className="mt-6 text-2xl">{user.pending ? "Waiting for approval" : "Your access has been paused"}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {user.pending
            ? `You signed in as ${user.email}. An admin needs to let you in first. Come back a little later.`
            : "An admin has removed your access to StudyKaro. If you think this is a mistake, talk to the person who invited you."}
        </p>
        <form action="/auth/signout" method="post" className="mt-6">
          <button className="btn-ghost w-full">Sign out</button>
        </form>
      </div>
    </main>
  );
}
