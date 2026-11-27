import type { PortfolioIssue } from "@/lib/queries";

type Kind = PortfolioIssue["kind"];

// Record<Kind, …> makes TypeScript complain if a new kind is added to the schema but not here
const styles: Record<Kind, string> = {
  CONFLICT: "bg-red-100 text-red-700",
  OVERLAP: "bg-red-100 text-red-700",
  MISSING: "bg-amber-100 text-amber-800",
  UNMATCHED: "bg-slate-100 text-slate-700",
  FAILED: "bg-slate-100 text-slate-700",
};

export function IssueKindBadge({ kind }: { kind: Kind }) {
  return (
    <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold tracking-wide ${styles[kind]}`}>{kind}</span>
  );
}
