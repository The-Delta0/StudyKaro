"use client";

export default function Error({ error, reset }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <p className="font-hand text-2xl text-pen">well, that's not right</p>
      <h1 className="mt-2 text-3xl">Something broke</h1>
      <p className="mt-3 text-ink-soft">Try again in a moment. If it keeps happening, send the admin this code:</p>
      <p className="meta mt-2">{error?.digest || "no code"}</p>
      <button onClick={reset} className="btn-primary mt-6">Try again</button>
    </main>
  );
}
