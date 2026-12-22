import Header from "./Header";

export default function Page({ user, children, wide = false }) {
  return (
    <>
      <Header user={user} />
      <main className={`mx-auto px-4 pb-24 pt-6 ${wide ? "max-w-7xl" : "max-w-6xl"}`}>{children}</main>
    </>
  );
}
