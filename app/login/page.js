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
      <div className="w-full max-w-md">
        <Logo size="lg" />
        <h1 className="mt-8 text-[2.1rem] leading-tight">
          Every chapter's notes,
          <br />
          in <span className="marker">one shared folder</span>.
        </h1>
        <p className="mt-4 max-w-sm text-ink-soft">
          Upload what you've got, grab what you missed. Your class adds to it together — and nothing that isn't schoolwork gets in.
        </p>

        <div className="card mt-8 p-5">
          <GoogleButton next={next} />
          <p className="meta mt-3 text-center">You'll need your class's invite link to see its folders.</p>
          {error && <p className="mt-3 text-center text-sm text-pen">That sign-in didn't go through. Try once more?</p>}
          <p className="meta mt-3 text-center"><a href="/privacy" className="underline">Privacy policy</a></p>
        </div>

        <div className="relative mt-10 hidden sm:block" aria-hidden="true">
          <div className="sticky-note ml-auto w-56 rotate-2">
            <p className="font-hand text-[22px] leading-6">anyone have the Ch 4 summary?? test is tmrw 😭</p>
            <p className="meta mt-2">— someone in 10-B, probably</p>
          </div>
        </div>
      </div>
    </main>
  );
}
