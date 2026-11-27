// Rent and lease logic that depends on a date.
// Nothing here is stored in the database: it is calculated when someone looks,
// so "current rent" is always correct, also next year.
//
// Dates are text in the form "YYYY-MM-DD" (the same as in reconcile.ts).
// In this format, comparing the text compares the dates: "2025-06-30" < "2025-07-01".

// amount null = the document contradicts itself: the rent is unclear from this date on
export type RentChangeLike = { effectiveFrom: string; amount: number | null };

export type LeaseLike = {
  startDate: string;
  endDate: string | null;
  initialRent: number | null;
  rentChanges: RentChangeLike[];
};

/**
 * The cold rent that applies on `date`:
 * the latest rent change with effectiveFrom <= date, otherwise the initial rent.
 *
 * Müller: initial 720, change to 780 from 2025-07-01
 *   rentOn(lease, "2025-06-30") → 720
 *   rentOn(lease, "2025-07-01") → 780
 *
 * Returns null if the rent is unknown (e.g. Yilmaz: 750 or 780?, or Schmidt from 2026-02-01: 590 or 600?).
 */
export function rentOn(lease: LeaseLike, date: string): number | null {
  const applied = lease.rentChanges
    .filter((c) => c.effectiveFrom <= date)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  // Not `?? initialRent`: an unclear change (amount null) must stay unclear, not fall back to the old rent
  return applied.length > 0 ? applied[0].amount : lease.initialRent;
}

/**
 * The last rent change that already applies on `date`, with the rent before it.
 * Müller on 2026-11-25 → { from: 720, to: 780, effectiveFrom: "2025-07-01" }
 */
export function lastRentChange(lease: LeaseLike, date: string) {
  const applied = lease.rentChanges
    .filter((c) => c.effectiveFrom <= date)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  const last = applied[applied.length - 1];
  if (!last) return null;
  const before = applied.length > 1 ? applied[applied.length - 2].amount : lease.initialRent;
  return { from: before, to: last.amount, effectiveFrom: last.effectiveFrom };
}

/** Is the lease running on `date`? start <= date and (no end or end >= date) */
export function isActiveOn(lease: Pick<LeaseLike, "startDate" | "endDate">, date: string): boolean {
  return lease.startDate <= date && (lease.endDate === null || lease.endDate >= date);
}

/**
 * The lease that is running on `date`, out of all leases of one unit.
 * 1. OG links today: Hoffmann (ended 2025-10-31) is skipped, Wagner (since 2025-11-01) is returned.
 * If none is running, the unit is vacant on that date → null.
 */
export function currentLease<T extends Pick<LeaseLike, "startDate" | "endDate">>(
  leases: T[],
  date: string,
): T | null {
  const active = leases
    .filter((l) => isActiveOn(l, date))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return active[0] ?? null;
}

/** A Date from the database (@db.Date, midnight UTC) → "YYYY-MM-DD". */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date at midnight UTC, for writing to a @db.Date column. */
export function fromIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Today as "YYYY-MM-DD". */
export function todayIso(): string {
  return toIsoDate(new Date());
}
