import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import GoogleButton from "./GoogleButton";

export default async function LoginPage({ searchParams }) {
  const { next = "/", error } = await searchParams;
  const user = await getUser();
  if (user) redirect(next);
  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm text-center">
        <Logo size="lg" />
        <div className="card mt-10 p-5">
          <GoogleButton next={next} />
          <p className="meta mt-3">You'll need your class's invite link to see its folders.</p>
          {error && <p className="mt-3 text-sm text-pen">That sign-in didn't go through. Try once more?</p>}
          <p className="meta mt-3"><a href="/privacy" className="underline">Privacy policy</a></p>
        </div>
      </div>
    </main>
  );
}
