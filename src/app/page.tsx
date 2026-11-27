import Link from "next/link";
import { Suspense } from "react";
import { UploadIcon } from "@/components/icons";
import { PageHeader } from "@/components/layout/PageHeader";
import { PortfolioList } from "@/components/portfolio/PortfolioList";
import { PortfolioStats } from "@/components/portfolio/PortfolioStats";
import { RecentActivity } from "@/components/portfolio/RecentActivity";

export default function PortfolioPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8 md:px-10">
      <PageHeader
        title="Portfolio"
        description="Built from all uploaded documents. The rent shown is the cold rent valid today."
        actions={
          <Link
            href="/upload"
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark"
          >
            <UploadIcon className="h-4 w-4" />
            Upload documents
          </Link>
        }
      />

      {/* Each part loads on its own; the title shows immediately */}
      <Suspense fallback={<div className="mt-8 h-32 animate-pulse rounded-xl bg-line/60" />}>
        <PortfolioStats />
      </Suspense>

      {/* Phone: one column. Large screen: properties left, activity right */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Suspense fallback={<p className="text-muted">Loading portfolio…</p>}>
          <PortfolioList />
        </Suspense>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-line/60" />}>
          <RecentActivity />
        </Suspense>
      </div>
    </main>
  );
}
