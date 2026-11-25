// Rent and lease logic that depends on a date.
// Nothing here is stored in the database: it is calculated when someone looks,
// so "current rent" is always correct, also next year.

export type RentChangeLike = { effectiveFrom: Date; amount: number };

export type LeaseLike = {
  startDate: Date;
  endDate: Date | null;
  initialRent: number | null;
  rentChanges: RentChangeLike[];
};

/**
 * The cold rent that applies on `date`:
 * the latest rent change with effectiveFrom <= date, otherwise the initial rent.
 *
 * Müller: initial 720, change to 780 from 2025-07-01
 *   rentOn(lease, 2025-06-30) → 720
 *   rentOn(lease, 2025-07-01) → 780
 *
 * Returns null if the rent is unknown (e.g. Yilmaz: 750 or 780?).
 */
export function rentOn(lease: LeaseLike, date: Date): number | null {
  const applied = lease.rentChanges
    .filter((c) => c.effectiveFrom.getTime() <= date.getTime())
    .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
  return applied[0]?.amount ?? lease.initialRent;
}

/** Is the lease running on `date`? start <= date and (no end or end >= date) */
export function isActiveOn(lease: Pick<LeaseLike, "startDate" | "endDate">, date: Date): boolean {
  const t = date.getTime();
  return lease.startDate.getTime() <= t && (lease.endDate === null || lease.endDate.getTime() >= t);
}

/**
 * The lease that is running on `date`, out of all leases of one unit.
 * 1. OG links today: Hoffmann (ended 2025-10-31) is skipped, Wagner (since 2025-11-01) is returned.
 * If none is running, the unit is vacant on that date → null.
 */
export function currentLease<T extends Pick<LeaseLike, "startDate" | "endDate">>(
  leases: T[],
  date: Date,
): T | null {
  const active = leases
    .filter((l) => isActiveOn(l, date))
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
  return active[0] ?? null;
}

/** "2025-07-01" → Date at midnight UTC. Anything else → null. */
export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);

  return d.toISOString().startsWith(value) ? d : null;
}

export function todayUtc(): Date {
  return parseIsoDate(new Date().toISOString().slice(0, 10))!;
}
