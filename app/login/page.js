import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { safeNext } from "@/lib/safe-next";
import GoogleButton from "./GoogleButton";

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const { error } = params;
  const user = await getUser();
  if (user) redirect(next);
  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-sm text-center">
        <Logo size="lg" />
        <div className="card mt-10 p-5">
          <GoogleButton next={next} />
          <p className="meta mt-3">Every class from KG to Class 12 — notes, videos, practice and tests in one place.</p>
          {error && <p className="mt-3 text-sm text-pen">That sign-in didn't go through. Try once more?</p>}
          <p className="meta mt-3"><a href="/privacy" className="underline">Privacy policy</a></p>
        </div>
      </div>
    </main>
  );
}
