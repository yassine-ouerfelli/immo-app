"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { AlertIcon } from "@/components/icons";

// Shown instead of a page when it crashes (e.g. the database is not running).
// The sidebar stays, because it lives in the layout above this file.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // In production, server errors only carry a short id (digest), never the details
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <div className="rounded-xl border border-line bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
          <AlertIcon />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">
          The page could not be loaded. Most often the database is not running: start Docker Desktop and run{" "}
          <code className="rounded bg-canvas px-1.5 py-0.5 text-ink">docker compose up -d</code>, then try again.
        </p>
        {digest && <p className="mt-3 text-xs text-muted">Error id: {digest}</p>}
        <button
          type="button"
          onClick={() => retry()}
          className="mt-6 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
