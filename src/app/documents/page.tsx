import type { Metadata } from "next";
import { Suspense } from "react";
import { DocumentList } from "@/components/documents/DocumentList";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Documents · Immo Portfolio" };

export default function DocumentsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 md:px-10">
      <PageHeader title="Documents" description="Every uploaded file, what the AI found, and what it cost." />

      <Suspense fallback={<p className="mt-8 text-muted">Loading documents…</p>}>
        <DocumentList />
      </Suspense>
    </main>
  );
}
