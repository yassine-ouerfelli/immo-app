import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getIssueCount } from "@/lib/queries";

export function NavBar() {
  return (
    <nav className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-6 px-6 py-3 text-sm">
        <Link href="/" className="font-semibold">
          Immo App
        </Link>
        <Link href="/" className="text-zinc-600 hover:text-foreground dark:text-zinc-400">
          Portfolio
        </Link>
        <Link href="/issues" className="text-zinc-600 hover:text-foreground dark:text-zinc-400">
          Open issues{" "}
          <Suspense fallback={null}>
            <IssueCount />
          </Suspense>
        </Link>
        <Link href="/upload" className="text-zinc-600 hover:text-foreground dark:text-zinc-400">
          Upload
        </Link>
        <Link href="/documents" className="text-zinc-600 hover:text-foreground dark:text-zinc-400">
          Documents
        </Link>
      </div>
    </nav>
  );
}

async function IssueCount() {
  await connection();
  const count = await getIssueCount();
  if (count === 0) return null;
  return <span className="rounded-full bg-red-100 px-1.5 text-xs text-red-800">{count}</span>;
}
