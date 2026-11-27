import Link from "next/link";
import type { PortfolioIssue } from "@/lib/queries";

const kinds = ["CONFLICT", "MISSING", "UNMATCHED", "OVERLAP", "FAILED"] as const;
const labels: Record<(typeof kinds)[number], string> = {
  CONFLICT: "Conflict",
  MISSING: "Missing",
  UNMATCHED: "Unmatched",
  OVERLAP: "Overlap",
  FAILED: "Failed",
};

// Filter buttons are plain links (?kind=…), so the page stays a server component
export function IssueFilter({ issues, active }: { issues: PortfolioIssue[]; active: string | null }) {
  const chips = [
    { href: "/issues", label: "All", count: issues.length, isActive: active === null },
    ...kinds.map((k) => ({
      href: `/issues?kind=${k}`,
      label: labels[k],
      count: issues.filter((i) => i.kind === k).length,
      isActive: active === k,
    })),
  ];

  return (
    <nav aria-label="Filter issues" className="mt-8 flex flex-wrap gap-2">
      {chips.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          aria-current={c.isActive ? "page" : undefined}
          className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
            c.isActive
              ? "border-ink bg-ink text-white"
              : "border-line bg-white text-muted hover:border-muted hover:text-ink"
          }`}
        >
          {c.label} <span className={c.isActive ? "text-white/70" : "text-muted"}>{c.count}</span>
        </Link>
      ))}
    </nav>
  );
}
