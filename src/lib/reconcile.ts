// Turns the AI's extractions (one per document) into ONE clean portfolio.
//
// Our code decides here, with simple fixed rules. No AI, no database.
//
//   Step 1  leases          → one lease per (building + unit + tenants + start date)
//   Step 2  terminations    → set the end date of the matching lease
//   Step 3  rent increases  → add a rent change to the matching lease
//   Step 4  tax notices     → attach to the building
//   Step 5  overlaps        → two leases on the same unit at the same time?
//
// Anything unclear becomes an issue instead of a guess.

import type { Extraction } from "./extraction";
import { normalizeAddress, normalizeName, normalizeUnit } from "./normalize";

// ── Types ─────────────────────────────────────

export type SourceDoc = { id: number; filename: string; extraction: Extraction };

export type IssueKind = "CONFLICT" | "MISSING" | "UNMATCHED" | "OVERLAP" | "FAILED";

export type PlannedIssue = {
  kind: IssueKind;
  title: string; // short, e.g. "Cold rent: 750,00 € or 780,00 €?"
  context?: string; // where, e.g. "Hauptstraße 5 · Wohnung Nr. 2 · Ahmet Yilmaz"
  message: string; // the longer explanation
  fingerprint: string; // a stable ID for the problem
  documentIds: number[];
};

export type PlannedTenant = { key: string; name: string };
// amount null = the letter contradicts itself: the rent is unclear from effectiveFrom on
export type PlannedRentChange = { effectiveFrom: string; amount: number | null; sourceDocumentId: number };

export type PlannedLease = {
  propertyKey: string;
  unitKey: string;
  tenants: PlannedTenant[];
  startDate: string;
  endDate: string | null;
  initialRent: number | null; // null = unclear
  rentChanges: PlannedRentChange[];
  sourceDocumentIds: number[];
};

export type PlannedUnit = { key: string; label: string; leases: PlannedLease[] };
export type PlannedProperty = { key: string; address: string; units: PlannedUnit[]; documentIds: number[] };
export type PortfolioPlan = { properties: PlannedProperty[]; issues: PlannedIssue[] };

// ── Helpers ───────────────────────────────────

/** True for a real date written as YYYY-MM-DD. */
export function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
}

// ── Text helpers for issue titles ──

const euro = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);
const germanDate = (iso: string) => iso.split("-").reverse().join(".");

const fieldLabels: Record<string, string> = {
  coldRent: "Cold rent",
  newColdRent: "New cold rent",
  leaseStart: "Lease start",
  leaseEnd: "Lease end",
  effectiveFrom: "Effective date",
  propertyAddress: "Address",
  unitLabel: "Unit",
  tenantNames: "Tenants",
};
const moneyFields = new Set(["coldRent", "newColdRent"]);

/** "750", "750,00 EUR", "1.165,00 €" in a money field → "750,00 €" … · "2025-07-01" → "01.07.2025" · else unchanged */
function showValue(field: string, value: string): string {
  const v = value.trim();
  if (moneyFields.has(field)) {
    const n = v.replace(/\s*(€|EUR)$/i, "");
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n)) return euro(Number(n.replace(/\./g, "").replace(",", "."))); // 1.165,00
    if (/^\d+([.,]\d+)?$/.test(n)) return euro(Number(n.replace(",", "."))); // 750 · 750,00 · 750.00
  }
  if (isIsoDate(v)) return germanDate(v);
  return v;
}

/** "Hauptstraße 5 · Wohnung Nr. 2 · Ahmet Yilmaz" from whatever the document names */
function where(x: Extraction): string {
  return [x.propertyAddress, x.unitLabel, x.tenantNames.join(", ")].filter(Boolean).join(" · ");
}

function tenantsOf(x: Extraction): PlannedTenant[] {
  return x.tenantNames
    .map((name) => ({ key: normalizeName(name), name: name.trim() }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

// ── Main function ─────────────────────────────

export function buildPortfolio(docs: SourceDoc[]): PortfolioPlan {
  const issues = new Map<string, PlannedIssue>(); // key = fingerprint, so no issue is added twice
  const addIssue = (issue: PlannedIssue) => {
    if (!issues.has(issue.fingerprint)) issues.set(issue.fingerprint, issue);
  };

  // The AI found a contradiction INSIDE one document (e.g. Yilmaz: 750 € vs 780 €).
  // Reported for every document type. Returns the fields that are contradictory.
  const reportAiConflicts = (doc: SourceDoc, key: string) => {
    const x = doc.extraction;
    for (const conflict of x.conflicts) {
      const label = fieldLabels[conflict.field] ?? conflict.field;
      addIssue({
        kind: "CONFLICT",
        title: `${label}: ${conflict.values.map((v) => showValue(conflict.field, v)).join(" or ")}?`,
        context: where(x),
        message: conflict.note || `The document gives different values for ${label.toLowerCase()}.`,
        fingerprint: `conflict:${key}:${conflict.field}`,
        documentIds: [doc.id],
      });
    }
    return new Set(x.conflicts.map((c) => c.field));
  };

  const leases = new Map<string, PlannedLease & { rents: number[] }>(); // key = lease key
  const addresses = new Map<string, string[]>(); // property key → spellings seen
  const unitLabels = new Map<string, string[]>(); // "propertyKey|unitKey" → spellings seen
  const taxNotices = new Map<string, number[]>(); // property key → document ids

  const remember = (map: Map<string, string[]>, key: string, value: string) =>
    map.set(key, [...(map.get(key) ?? []), value.trim()]);

  // ── Step 1: leases ──
  for (const doc of docs) {
    const x = doc.extraction;
    if (x.docType !== "lease") continue;

    const tenants = tenantsOf(x);
    if (!x.propertyAddress || !x.unitLabel || tenants.length === 0 || !isIsoDate(x.leaseStart)) {
      addIssue({
        kind: "MISSING",
        title: "Lease is missing key data",
        context: where(x),
        message: `Lease in ${doc.filename} is missing address, unit, tenant or start date.`,
        fingerprint: `missing:${doc.filename}`,
        documentIds: [doc.id],
      });
      continue;
    }

    const propertyKey = normalizeAddress(x.propertyAddress);
    const unitKey = normalizeUnit(x.unitLabel);
    remember(addresses, propertyKey, x.propertyAddress);
    remember(unitLabels, `${propertyKey}|${unitKey}`, x.unitLabel);

    // Same unit + same tenants + same start date = the same lease (e.g. the Becker copy).
    const leaseKey = `${propertyKey}|${unitKey}|${tenants.map((t) => t.key).join("+")}|${x.leaseStart}`;
    let lease = leases.get(leaseKey);
    if (!lease) {
      lease = {
        propertyKey,
        unitKey,
        tenants,
        startDate: x.leaseStart,
        endDate: isIsoDate(x.leaseEnd) ? x.leaseEnd : null,
        initialRent: null,
        rentChanges: [],
        sourceDocumentIds: [],
        rents: [],
      };
      leases.set(leaseKey, lease);
    }
    lease.sourceDocumentIds.push(doc.id);
    if (x.coldRent !== null) lease.rents.push(x.coldRent);

    reportAiConflicts(doc, leaseKey);
  }

  // The initial rent is only set when it is clear: exactly one value, no conflict reported.
  for (const [leaseKey, lease] of leases) {
    const values = [...new Set(lease.rents)];
    const hasConflict = issues.has(`conflict:${leaseKey}:coldRent`);
    if (values.length === 1 && !hasConflict) {
      lease.initialRent = values[0];
    } else if (values.length > 1) {
      addIssue({
        kind: "CONFLICT",
        title: `Cold rent: ${values.map(euro).join(" or ")}?`,
        context: `${lease.tenants.map((t) => t.name).join(", ")} · lease from ${germanDate(lease.startDate)}`,
        message: "The documents of this lease give different cold rents.",
        fingerprint: `conflict:${leaseKey}:coldRent`,
        documentIds: lease.sourceDocumentIds,
      });
    } else if (!hasConflict) {
      addIssue({
        kind: "MISSING",
        title: "Cold rent missing",
        context: `${lease.tenants.map((t) => t.name).join(", ")} · lease from ${germanDate(lease.startDate)}`,
        message: `No cold rent found for the lease starting ${lease.startDate}.`,
        fingerprint: `missing:${leaseKey}:coldRent`,
        documentIds: lease.sourceDocumentIds,
      });
    }
  }

  // Letters (termination, rent increase) belong to a lease with the same building + unit + tenant.
  const findLease = (doc: SourceDoc, onDate: string) => {
    const x = doc.extraction;
    if (!x.propertyAddress || !x.unitLabel) return null;
    const propertyKey = normalizeAddress(x.propertyAddress);
    const unitKey = normalizeUnit(x.unitLabel);
    const tenantKeys = tenantsOf(x).map((t) => t.key);

    const matches = [...leases.values()].filter(
      (lease) =>
        lease.propertyKey === propertyKey &&
        lease.unitKey === unitKey &&
        lease.tenants.some((t) => tenantKeys.includes(t.key)) &&
        lease.startDate <= onDate,
    );
    // Exactly one match, otherwise we don't know which lease is meant.
    if (matches.length !== 1) return null;
    remember(unitLabels, `${propertyKey}|${unitKey}`, x.unitLabel); // "EG links" from the letter
    return matches[0];
  };

  const unmatched = (doc: SourceDoc) =>
    addIssue({
      kind: "UNMATCHED",
      title: "No matching lease found",
      context: where(doc.extraction),
      message: `${doc.filename} could not be linked to exactly one uploaded lease. Is the lease missing?`,
      fingerprint: `unmatched:${doc.filename}`,
      documentIds: [doc.id],
    });

  // ── Step 2: terminations ──
  for (const doc of docs) {
    const x = doc.extraction;
    if (x.docType !== "termination") continue;
    const contradictory = reportAiConflicts(doc, doc.filename);
    if (!isIsoDate(x.leaseEnd)) {
      // Empty because the letter contradicts itself? Then the conflict already explains it.
      if (!contradictory.has("leaseEnd")) {
        addIssue({
          kind: "MISSING",
          title: "End date missing",
          context: where(x),
          message: `${doc.filename}: no end date found.`,
          fingerprint: `missing:${doc.filename}`,
          documentIds: [doc.id],
        });
      }
      continue;
    }
    const lease = findLease(doc, x.leaseEnd);
    if (!lease) {
      unmatched(doc);
      continue;
    }
    // Another document already gave a DIFFERENT end date → don't overwrite, flag it.
    if (lease.endDate !== null && lease.endDate !== x.leaseEnd) {
      addIssue({
        kind: "CONFLICT",
        title: `End date: ${germanDate(lease.endDate)} or ${germanDate(x.leaseEnd)}?`,
        context: where(x),
        message: `${doc.filename} says ${germanDate(x.leaseEnd)}, but another document says ${germanDate(lease.endDate)}.`,
        fingerprint: `conflict:${doc.filename}:endDate`,
        documentIds: [...lease.sourceDocumentIds, doc.id],
      });
      continue;
    }
    // Same end date twice (e.g. a copy of the letter) is fine: just one more source.
    lease.endDate = x.leaseEnd;
    lease.sourceDocumentIds.push(doc.id);
  }

  // ── Step 3: rent increases ──
  for (const doc of docs) {
    const x = doc.extraction;
    if (x.docType !== "rent_increase") continue;
    const contradictory = reportAiConflicts(doc, doc.filename);
    const from = isIsoDate(x.effectiveFrom) ? x.effectiveFrom : null;
    // The date is clear but the amount contradicts itself (e.g. 590 € vs 600 €): keep the increase without an amount,
    // so the rent counts as unclear from that date on instead of silently staying at the old value.
    const amountUnclear = x.newColdRent === null && contradictory.has("newColdRent");
    if (from === null || (x.newColdRent === null && !amountUnclear)) {
      // Empty because the letter contradicts itself? Then the conflict already explains it.
      if (!contradictory.has("newColdRent") && !contradictory.has("effectiveFrom")) {
        addIssue({
          kind: "MISSING",
          title: "New rent or date missing",
          context: where(x),
          message: `${doc.filename}: no new rent or start date found.`,
          fingerprint: `missing:${doc.filename}`,
          documentIds: [doc.id],
        });
      }
      continue;
    }
    const lease = findLease(doc, from);
    if (!lease) {
      unmatched(doc);
      continue;
    }
    // Is there already a rent change for the same day (from another document)?
    const amount = x.newColdRent; // null = unclear
    const sameDay = lease.rentChanges.find((change) => change.effectiveFrom === from);
    if (sameDay && sameDay.amount !== amount) {
      // Different amounts for the same day → don't pick one, flag it (unless one is already a reported conflict).
      if (sameDay.amount !== null && amount !== null) {
        addIssue({
          kind: "CONFLICT",
          title: `New cold rent from ${germanDate(from)}: ${euro(sameDay.amount)} or ${euro(amount)}?`,
          context: where(x),
          message: `${doc.filename} says ${euro(amount)}, but another document says ${euro(sameDay.amount)} for the same day.`,
          fingerprint: `conflict:${doc.filename}:newColdRent`,
          documentIds: [sameDay.sourceDocumentId, doc.id],
        });
      }
      sameDay.amount = null; // two different answers for the same day: the rent is unclear from then on
      lease.sourceDocumentIds.push(doc.id);
      continue;
    }
    // Same amount for the same day (e.g. a copy of the letter) → don't add it twice.
    if (!sameDay) {
      lease.rentChanges.push({ effectiveFrom: from, amount, sourceDocumentId: doc.id });
    }
    lease.sourceDocumentIds.push(doc.id);
  }

  // ── Step 4: documents about a building (tax notice) or unknown documents ──
  for (const doc of docs) {
    const x = doc.extraction;
    if (x.docType === "tax_notice" && x.propertyAddress) {
      const propertyKey = normalizeAddress(x.propertyAddress);
      remember(addresses, propertyKey, x.propertyAddress);
      taxNotices.set(propertyKey, [...(taxNotices.get(propertyKey) ?? []), doc.id]);
    } else if (x.docType === "tax_notice" || x.docType === "other") {
      // The AI's short description tells the user what the unknown document is
      const what = x.notes ? `: ${x.notes}` : " (not a lease document or no address).";
      addIssue({
        kind: "UNMATCHED",
        title: x.docType === "other" ? "Unknown document type" : "Tax notice without address",
        message: `${doc.filename} was not used${what}`,
        fingerprint: `unmatched:${doc.filename}`,
        documentIds: [doc.id],
      });
    }
  }

  // ── Build the tree: properties → units → leases ──
  const properties = new Map<string, PlannedProperty>();
  const getProperty = (key: string) => {
    if (!properties.has(key)) {
      // Show the longest spelling, e.g. "… Offenbach am Main" rather than "… Offenbach".
      const address = (addresses.get(key) ?? [key]).sort((a, b) => b.length - a.length)[0];
      properties.set(key, { key, address, units: [], documentIds: taxNotices.get(key) ?? [] });
    }
    return properties.get(key)!;
  };

  for (const [unitId, labels] of unitLabels) {
    const [propertyKey, unitKey] = unitId.split("|");
    const unitLeases = [...leases.values()]
      .filter((l) => l.propertyKey === propertyKey && l.unitKey === unitKey)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    // Show the shortest spelling, e.g. "EG links" rather than "Erdgeschoss links".
    const label = [...labels].sort((a, b) => a.length - b.length)[0];
    getProperty(propertyKey).units.push({ key: unitKey, label, leases: unitLeases });

    // ── Step 5: overlapping leases (did we miss a termination?) ──
    for (let i = 1; i < unitLeases.length; i++) {
      const before = unitLeases[i - 1];
      const after = unitLeases[i];
      if (before.endDate === null || before.endDate >= after.startDate) {
        addIssue({
          kind: "OVERLAP",
          title: "Two leases at the same time",
          context: `${getProperty(propertyKey).address} · ${label}`,
          message: `The lease of ${before.tenants[0].name} has no end before ${after.tenants[0].name} moves in (${germanDate(after.startDate)}). Is a termination missing?`,
          fingerprint: `overlap:${unitId}:${after.startDate}`,
          documentIds: [...before.sourceDocumentIds, ...after.sourceDocumentIds],
        });
      }
    }
  }
  for (const key of taxNotices.keys()) getProperty(key);

  const sorted = [...properties.values()].sort((a, b) => a.address.localeCompare(b.address));
  for (const property of sorted) property.units.sort((a, b) => a.label.localeCompare(b.label));

  return { properties: sorted, issues: [...issues.values()] };
}
