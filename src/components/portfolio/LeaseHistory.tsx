import { formatDate } from "@/lib/format";
import type { PortfolioUnit } from "@/lib/queries";

// <details> opens/closes without any JavaScript
export function LeaseHistory({ leases }: { leases: PortfolioUnit["history"] }) {
  return (
    <details className="mt-1 text-xs text-muted">
      <summary className="cursor-pointer hover:text-ink">All {leases.length} leases</summary>
      <ul className="mt-1 list-disc pl-4">
        {leases.map((l) => (
          <li key={l.id}>
            {l.tenants.join(", ")}: {formatDate(l.startDate)} – {l.endDate ? formatDate(l.endDate) : "open"}
          </li>
        ))}
      </ul>
    </details>
  );
}
