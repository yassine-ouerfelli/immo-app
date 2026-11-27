import Link from "next/link";

// Shown for every URL that has no page, e.g. /portfolioo
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <div className="rounded-xl border border-line bg-white p-8 text-center shadow-sm">
        <p className="text-4xl font-semibold text-brand">404</p>
        <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted">This page does not exist.</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Back to the portfolio
        </Link>
      </div>
    </main>
  );
}
