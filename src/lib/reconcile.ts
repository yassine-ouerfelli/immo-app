// THE HEART OF THE APP: turn the AI's per-document facts into one clean portfolio.
//
// Pure function: no database, no AI, no Date.now(). Same input → same output.
// That is what makes it testable and explainable.
//
//   reconcile(all documents) → { properties, units, tenants, leases, issues }
//
// It always looks at ALL documents together, so the upload order does not matter
// (e.g. a termination letter uploaded before its lease still finds the lease).
//
// Rule of thumb in this file:
//   a clear rule decides        → the code decides
//   it would be a guess         → OpenIssue, the landlord decides

import type { Extraction } from "./extraction"; // `import type`: only the shape, not the AI client
import { normalizeAddress, normalizeName, normalizeUnit } from "./normalize";
import { parseIsoDate } from "./rent";

// ─────────────────────────────────────────────
// Input and output types
// ─────────────────────────────────────────────

export type DocInput = {
  id: number;
  filename: string;
  status: "PENDING" | "PROCESSING" | "DONE" | "FAILED";
  error: string | null;
  extraction: Extraction | null;
};

export type IssueKind = "CONFLICT" | "MISSING" | "UNMATCHED" | "OVERLAP" | "FAILED";

export type PlannedIssue = {
  kind: IssueKind;
  message: string;
  fingerprint: string; // stable identity, e.g. "conflict:lease:hauptstrasse 5 64283|whg 2|ahmet yilmaz|2023-02-01:coldRent"
  documentIds: number[];
  details?: Record<string, unknown>;
};

export type PlannedProperty = { key: string; address: string; documentIds: number[] };
export type PlannedUnit = { propertyKey: string; key: string; label: string };
export type PlannedTenant = { key: string; name: string };
export type PlannedRentChange = { effectiveFrom: Date; amount: number; documentId: number };

export type PlannedLease = {
  key: string;
  propertyKey: string;
  unitKey: string;
  tenantKeys: string[];
  startDate: Date;
  endDate: Date | null;
  initialRent: number | null; // null = unclear, there is an issue explaining why
  rentChanges: PlannedRentChange[];
  documentIds: number[];
};

export type PortfolioPlan = {
  properties: PlannedProperty[];
  units: PlannedUnit[];
  tenants: PlannedTenant[];
  leases: PlannedLease[];
  issues: PlannedIssue[];
};

// ─────────────────────────────────────────────
// Small helpers
// ─────────────────────────────────────────────

const iso = (d: Date) => d.toISOString().slice(0, 10);
const euro = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/** "Several spellings were seen; which one do we show?" → the most frequent, then the longest. */
function pickLabel(candidates: string[]): string {
  const counts = new Map<string, number>();
  for (const c of candidates) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0];
}

/** Do two tenant lists share at least one person? */
function sharesTenant(a: string[], b: string[]): boolean {
  return a.some((t) => b.includes(t));
}

// ─────────────────────────────────────────────
// The main function
// ─────────────────────────────────────────────

export function reconcile(documents: DocInput[]): PortfolioPlan {
  const issues = new Map<string, PlannedIssue>(); // keyed by fingerprint → never the same issue twice
  const addIssue = (issue: PlannedIssue) => {
    const existing = issues.get(issue.fingerprint);
    if (existing) {
      existing.documentIds = [...new Set([...existing.documentIds, ...issue.documentIds])];
    } else {
      issues.set(issue.fingerprint, issue);
    }
  };

  const properties = new Map<string, { addresses: string[]; documentIds: Set<number> }>();
  const unitLabels = new Map<string, { propertyKey: string; key: string; labels: string[] }>();
  const tenants = new Map<string, string[]>(); // normalized name → spellings seen
  const leases = new Map<string, PlannedLease>();

  // Sort by id so the result never depends on the order the database returns rows in.
  const docs = [...documents].sort((a, b) => a.id - b.id);

  // Remember a property / unit / tenant that some document mentions.
  const seeProperty = (address: string, docId: number) => {
    const key = normalizeAddress(address);
    const p = properties.get(key) ?? { addresses: [], documentIds: new Set<number>() };
    p.addresses.push(address);
    p.documentIds.add(docId);
    properties.set(key, p);
    return key;
  };
  const seeUnit = (propertyKey: string, label: string) => {
    const key = normalizeUnit(label);
    const id = `${propertyKey}|${key}`;
    const u = unitLabels.get(id) ?? { propertyKey, key, labels: [] };
    u.labels.push(label);
    unitLabels.set(id, u);
    return key;
  };
  const seeTenants = (names: string[]) =>
    names.map((name) => {
      const key = normalizeName(name);
      tenants.set(key, [...(tenants.get(key) ?? []), name]);
      return key;
    });

  // ── Pass 1: documents that could not be read, and conflicts the AI reported ──
  for (const doc of docs) {
    if (doc.status === "FAILED") {
      addIssue({
        kind: "FAILED",
        message: `${doc.filename} could not be read: ${doc.error ?? "unknown error"}`,
        fingerprint: `failed:doc:${doc.id}`,
        documentIds: [doc.id],
      });
    }
  }
  const usable = docs.filter((d) => d.status === "DONE" && d.extraction);

  // ── Pass 2: leases ──
  for (const doc of usable.filter((d) => d.extraction!.docType === "lease")) {
    const ex = doc.extraction!;
    const startDate = parseIsoDate(ex.leaseStart);

    const missing = [
      !ex.propertyAddress && "property address",
      !ex.unitLabel && "unit",
      ex.tenantNames.length === 0 && "tenant name",
      !startDate && "start date",
    ].filter(Boolean);
    if (missing.length > 0) {
      addIssue({
        kind: "MISSING",
        message: `${doc.filename}: lease without ${missing.join(", ")}. It was not added to the portfolio.`,
        fingerprint: `missing:doc:${doc.id}`,
        documentIds: [doc.id],
        details: { missing },
      });
      // The building itself is still known, so keep it.
      if (ex.propertyAddress) seeProperty(ex.propertyAddress, doc.id);
      continue;
    }

    const propertyKey = seeProperty(ex.propertyAddress!, doc.id);
    const unitKey = seeUnit(propertyKey, ex.unitLabel!);
    const tenantKeys = [...new Set(seeTenants(ex.tenantNames))].sort();
    const endDate = parseIsoDate(ex.leaseEnd);

    // Same unit + same tenants + same start = the same lease (e.g. the Becker copy).
    const key = `${propertyKey}|${unitKey}|${tenantKeys.join("+")}|${iso(startDate!)}`;
    const existing = leases.get(key);

    if (!existing) {
      leases.set(key, {
        key,
        propertyKey,
        unitKey,
        tenantKeys,
        startDate: startDate!,
        endDate,
        initialRent: ex.coldRent,
        rentChanges: [],
        documentIds: [doc.id],
      });
    } else {
      // A second document for the same lease: merge, but compare the values.
      existing.documentIds.push(doc.id);
      if (ex.coldRent !== null && existing.initialRent !== null && ex.coldRent !== existing.initialRent) {
        addIssue({
          kind: "CONFLICT",
          message: `Two documents give different cold rents for the same lease: ${euro(existing.initialRent)} vs ${euro(ex.coldRent)}.`,
          fingerprint: `conflict:lease:${key}:coldRent`,
          documentIds: [...existing.documentIds],
          details: { field: "coldRent", values: [existing.initialRent, ex.coldRent] },
        });
        existing.initialRent = null; // don't pick one
      } else if (existing.initialRent === null && ex.coldRent !== null) {
        existing.initialRent = ex.coldRent;
      }
    }

    // The AI found different values INSIDE this one document (Yilmaz: 750 in § 4, 780 in the attachment).
    for (const c of ex.conflicts) {
      const lease = leases.get(key)!;
      if (c.field === "coldRent") lease.initialRent = null;
      addIssue({
        kind: "CONFLICT",
        message: `${doc.filename}: different values for ${c.field} (${c.values.join(" vs ")}). ${c.note}`,
        fingerprint: `conflict:lease:${key}:${c.field}`,
        documentIds: [doc.id],
        details: { field: c.field, values: c.values, note: c.note },
      });
    }

    if (ex.coldRent === null && !ex.conflicts.some((c) => c.field === "coldRent")) {
      addIssue({
        kind: "MISSING",
        message: `${doc.filename}: no cold rent found in the lease.`,
        fingerprint: `missing:lease:${key}:coldRent`,
        documentIds: [doc.id],
      });
    }
  }

  const leaseList = () => [...leases.values()];

  /**
   * Find the lease a letter (rent increase / termination) is about.
   * Must match: same property, a shared tenant, and the unit if the letter names one.
   * `onDate` (optional): the lease must be running on that date.
   * Returns the lease, or why it could not be matched.
   */
  const findLease = (ex: Extraction, onDate: Date | null) => {
    if (!ex.propertyAddress || ex.tenantNames.length === 0) return { error: "no address or tenant in the letter" };
    const propertyKey = normalizeAddress(ex.propertyAddress);
    const unitKey = ex.unitLabel ? normalizeUnit(ex.unitLabel) : null;
    const tenantKeys = ex.tenantNames.map(normalizeName);

    const candidates = leaseList().filter(
      (l) =>
        l.propertyKey === propertyKey &&
        (unitKey === null || l.unitKey === unitKey) &&
        sharesTenant(l.tenantKeys, tenantKeys) &&
        (onDate === null || l.startDate.getTime() <= onDate.getTime()),
    );
    if (candidates.length === 0) return { error: "no matching lease found" };
    if (candidates.length > 1) return { error: `${candidates.length} leases could match` };
    return { lease: candidates[0] };
  };

  // ── Pass 3: rent increases ──
  for (const doc of usable.filter((d) => d.extraction!.docType === "rent_increase")) {
    const ex = doc.extraction!;
    if (ex.propertyAddress) seeProperty(ex.propertyAddress, doc.id);
    const effectiveFrom = parseIsoDate(ex.effectiveFrom);

    if (ex.newColdRent === null || !effectiveFrom) {
      addIssue({
        kind: "MISSING",
        message: `${doc.filename}: rent increase without ${ex.newColdRent === null ? "new rent" : "effective date"}.`,
        fingerprint: `missing:doc:${doc.id}`,
        documentIds: [doc.id],
      });
      continue;
    }

    const match = findLease(ex, effectiveFrom);
    if (!match.lease) {
      addIssue({
        kind: "UNMATCHED",
        message: `${doc.filename}: rent increase for ${ex.tenantNames.join(", ") || "unknown tenant"} to ${euro(ex.newColdRent)} from ${iso(effectiveFrom)}, but ${match.error}.`,
        fingerprint: `unmatched:doc:${doc.id}`,
        documentIds: [doc.id],
      });
      continue;
    }

    const lease = match.lease;
    lease.documentIds.push(doc.id);
    const sameDay = lease.rentChanges.find((c) => c.effectiveFrom.getTime() === effectiveFrom.getTime());
    if (!sameDay) {
      lease.rentChanges.push({ effectiveFrom, amount: ex.newColdRent, documentId: doc.id });
    } else if (sameDay.amount !== ex.newColdRent) {
      addIssue({
        kind: "CONFLICT",
        message: `Two rent increases from ${iso(effectiveFrom)} with different amounts: ${euro(sameDay.amount)} vs ${euro(ex.newColdRent)}.`,
        fingerprint: `conflict:lease:${lease.key}:rentChange:${iso(effectiveFrom)}`,
        documentIds: [sameDay.documentId, doc.id],
      });
    } // same day + same amount = a copy of the same letter → nothing to do
  }

  // ── Pass 4: terminations ──
  for (const doc of usable.filter((d) => d.extraction!.docType === "termination")) {
    const ex = doc.extraction!;
    if (ex.propertyAddress) seeProperty(ex.propertyAddress, doc.id);
    const endDate = parseIsoDate(ex.leaseEnd);

    if (!endDate) {
      addIssue({
        kind: "MISSING",
        message: `${doc.filename}: termination without an end date.`,
        fingerprint: `missing:doc:${doc.id}`,
        documentIds: [doc.id],
      });
      continue;
    }

    const match = findLease(ex, endDate);
    if (!match.lease) {
      addIssue({
        kind: "UNMATCHED",
        message: `${doc.filename}: termination for ${ex.tenantNames.join(", ") || "unknown tenant"} on ${iso(endDate)}, but ${match.error}.`,
        fingerprint: `unmatched:doc:${doc.id}`,
        documentIds: [doc.id],
      });
      continue;
    }

    const lease = match.lease;
    lease.documentIds.push(doc.id);
    if (lease.endDate && lease.endDate.getTime() !== endDate.getTime()) {
      addIssue({
        kind: "CONFLICT",
        message: `Different end dates for the same lease: ${iso(lease.endDate)} vs ${iso(endDate)}.`,
        fingerprint: `conflict:lease:${lease.key}:endDate`,
        documentIds: [...lease.documentIds],
      });
    } else {
      lease.endDate = endDate;
    }
  }

  // ── Pass 5: other documents (e.g. the property-tax scan) → attach to the building ──
  for (const doc of usable.filter((d) => ["tax_notice", "other"].includes(d.extraction!.docType))) {
    const ex = doc.extraction!;
    if (ex.propertyAddress) {
      seeProperty(ex.propertyAddress, doc.id);
    } else {
      addIssue({
        kind: "MISSING",
        message: `${doc.filename}: could not tell which building this document belongs to.`,
        fingerprint: `missing:doc:${doc.id}`,
        documentIds: [doc.id],
      });
    }
  }

  // ── Pass 6: leases on the same unit must not overlap in time ──
  const byUnit = new Map<string, PlannedLease[]>();
  for (const l of leaseList()) {
    const id = `${l.propertyKey}|${l.unitKey}`;
    byUnit.set(id, [...(byUnit.get(id) ?? []), l]);
  }
  for (const [unitId, list] of byUnit) {
    list.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const next = list[i];
      if (prev.endDate === null || prev.endDate.getTime() >= next.startDate.getTime()) {
        addIssue({
          kind: "OVERLAP",
          message:
            `Unit ${unitId}: a new lease starts ${iso(next.startDate)}, but the previous lease ` +
            (prev.endDate ? `only ends ${iso(prev.endDate)}.` : "has no end date (termination missing?)."),
          fingerprint: `overlap:${prev.key}:${next.key}`,
          documentIds: [...prev.documentIds, ...next.documentIds],
        });
      }
    }
  }

  // ── Build the output ──
  return {
    properties: [...properties.entries()].map(([key, p]) => ({
      key,
      address: pickLabel(p.addresses),
      documentIds: [...p.documentIds],
    })),
    units: [...unitLabels.values()].map((u) => ({
      propertyKey: u.propertyKey,
      key: u.key,
      label: pickLabel(u.labels),
    })),
    tenants: [...tenants.entries()].map(([key, names]) => ({ key, name: pickLabel(names) })),
    leases: leaseList().map((l) => ({ ...l, documentIds: [...new Set(l.documentIds)] })),
    issues: [...issues.values()],
  };
}
