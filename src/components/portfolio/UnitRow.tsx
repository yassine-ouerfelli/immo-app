import Link from "next/link";
import { AlertIcon } from "@/components/icons";
import { formatDate, formatEuro } from "@/lib/format";
import type { PortfolioUnit } from "@/lib/queries";
import { LeaseHistory } from "./LeaseHistory";

export function UnitRow({ unit }: { unit: PortfolioUnit }) {
  const c = unit.current;
  const notes = unitNotes(unit);

  return (
    <tr className="border-t border-line align-top">
      <td className="px-5 py-4">
        <p className="font-medium">{unit.label}</p>
        {notes.map((note) => (
          <p key={note} className="mt-1 text-xs text-muted">
            {note}
          </p>
        ))}
        {unit.history.length > 2 && <LeaseHistory leases={unit.history} />}
      </td>

      {c ? (
        <>
          <td className="px-5 py-4">
            {c.tenants.join(", ")}
            {c.endDate && <p className="mt-1 text-xs text-muted">until {formatDate(c.endDate)}</p>}
          </td>
          <td className="px-5 py-4 text-muted">{formatDate(c.startDate)}</td>
          <td className="px-5 py-4 text-right font-semibold tabular-nums">
            {c.rent === null ? <UnclearBadge /> : formatEuro(c.rent)}
          </td>
        </>
      ) : (
        <td className="px-5 py-4" colSpan={3}>
          <span className="rounded-md bg-canvas px-2 py-1 text-xs font-medium text-muted">Vacant</span>
        </td>
      )}
    </tr>
  );
}

// Short history lines under the unit name
function unitNotes(unit: PortfolioUnit): string[] {
  const notes: string[] = [];
  const inc = unit.lastIncrease;
  if (inc && inc.to === null) {
    notes.push(`Rent increase on ${formatDate(inc.effectiveFrom)} with unclear amount`);
  } else if (inc && inc.from !== null) {
    notes.push(`Increased from ${formatEuro(inc.from)} on ${formatDate(inc.effectiveFrom)}`);
  }
  const prev = unit.previous;
  if (prev) {
    notes.push(`Before: ${prev.tenants.join(", ")}${prev.endDate ? ` until ${formatDate(prev.endDate)}` : ""}`);
  }
  return notes;
}

// Unknown rent = open item, never a guess. Links to the issue that explains why.
function UnclearBadge() {
  return (
    <Link
      href="/issues"
      className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-200"
    >
      <AlertIcon className="h-3.5 w-3.5" />
      Unclear · see issue
    </Link>
  );
}
