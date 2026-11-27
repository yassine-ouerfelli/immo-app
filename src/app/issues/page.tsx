import type { Metadata } from "next";
import { Suspense } from "react";
import { IssueList } from "@/components/issues/IssueList";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Open issues · Immo Portfolio" };

export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 md:px-10">
      <PageHeader
        title="Open issues"
        description="Everything the app could not decide on its own. Shown here instead of guessed."
      />

      {/* searchParams (e.g. ?kind=CONFLICT) is only known per request, so it is read inside Suspense */}
      <Suspense fallback={<p className="mt-8 text-muted">Loading issues…</p>}>
        <IssueList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
