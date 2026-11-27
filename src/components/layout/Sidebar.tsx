import { connection } from "next/server";
import { Suspense } from "react";
import { AlertIcon, FileIcon, GridIcon, HomeIcon, UploadIcon } from "@/components/icons";
import { formatUsd } from "@/lib/format";
import { getDocumentStats, getIssueCount } from "@/lib/queries";
import { NavLink } from "./NavLink";

export function Sidebar() {
  return (
    <aside className="border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-b-0">
      <div className="flex items-center gap-3 px-6 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-dark text-white">
          <HomeIcon className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold leading-tight">Immo App</p>
          <p className="text-xs text-muted">Documents in, portfolio out</p>
        </div>
      </div>

      <nav aria-label="Main" className="flex flex-wrap gap-1 px-3 pb-3 md:flex-col md:flex-nowrap">
        <NavLink href="/" icon={<GridIcon />}>
          Portfolio
        </NavLink>
        <NavLink
          href="/issues"
          icon={<AlertIcon />}
          badge={
            <Suspense fallback={null}>
              <IssueBadge />
            </Suspense>
          }
        >
          Open issues
        </NavLink>
        <NavLink href="/upload" icon={<UploadIcon />}>
          Upload
        </NavLink>
        <NavLink href="/documents" icon={<FileIcon />}>
          Documents
        </NavLink>
      </nav>

      <div className="mt-auto hidden border-t border-line px-6 py-4 md:block">
        <Suspense fallback={null}>
          <SidebarStats />
        </Suspense>
      </div>
    </aside>
  );
}

// The sidebar is in the root layout, where error.tsx cannot catch errors.
// So if the database is down, these small parts just show nothing instead of breaking every page.
async function IssueBadge() {
  await connection();
  const count = await getIssueCount().catch(() => 0);
  if (count === 0) return null;
  return <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{count}</span>;
}

async function SidebarStats() {
  await connection();
  const stats = await getDocumentStats().catch(() => null);
  if (!stats) return null;
  return (
    <dl className="space-y-1.5 text-xs">
      <div className="flex justify-between">
        <dt className="text-muted">Documents</dt>
        <dd className="font-semibold">{stats.count}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">AI cost</dt>
        <dd className="font-semibold">{formatUsd(stats.totalCostUsd)}</dd>
      </div>
    </dl>
  );
}
