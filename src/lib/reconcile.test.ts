// Tests for the reconciliation, using hand-written extractions (in __fixtures__/) that look like
// what the AI returns for the ten sample documents. No AI calls, no database.
import { describe, expect, it } from "vitest";
import type { Extraction } from "./extraction";
import { reconcile, type DocInput } from "./reconcile";
import fixtures from "./__fixtures__/extractions.json";

// A blank extraction; each document below only fills in what it contains.
const blank: Extraction = {
  docType: "other",
  propertyAddress: null,
  unitLabel: null,
  tenantNames: [],
  leaseStart: null,
  leaseEnd: null,
  coldRent: null,
  newColdRent: null,
  effectiveFrom: null,
  conflicts: [],
  evidence: [],
  notes: null,
};

let nextId = 1;
const doc = (filename: string, ex: Partial<Extraction>): DocInput => ({
  id: nextId++,
  filename,
  status: "DONE",
  error: null,
  extraction: { ...blank, ...ex },
});

// The ten sample documents, as the AI should extract them: see __fixtures__/extractions.json.
// Each entry only lists the fields that document contains; the rest comes from `blank`.
const SAMPLE: DocInput[] = fixtures.map((f) => doc(f.filename, f.extraction as Partial<Extraction>));

const leaseOf = (plan: ReturnType<typeof reconcile>, tenantKey: string) =>
  plan.leases.find((l) => l.tenantKeys.includes(tenantKey));

describe("reconcile with the ten sample documents", () => {
  const plan = reconcile(SAMPLE);

  it("creates 2 properties, 5 units, 6 tenants and 6 leases (nothing twice)", () => {
    expect(plan.properties.map((p) => p.key).sort()).toEqual([
      "hauptstrasse 5 64283",
      "lindenstrasse 12 63065",
    ]);
    expect(plan.units).toHaveLength(5);
    expect(plan.tenants).toHaveLength(6);
    expect(plan.leases).toHaveLength(6);
  });

  it("merges the Becker copy into one lease with two source documents", () => {
    expect(leaseOf(plan, "becker thomas")?.documentIds).toHaveLength(2);
  });

  it("applies Müller's rent increase to her lease", () => {
    const lease = leaseOf(plan, "anna mueller")!;
    expect(lease.initialRent).toBe(720);
    expect(lease.rentChanges).toEqual([
      expect.objectContaining({ amount: 780, effectiveFrom: new Date("2025-07-01T00:00:00Z") }),
    ]);
  });

  it("ends Hoffmann's lease from the termination letter, Wagner follows without overlap", () => {
    expect(leaseOf(plan, "hoffmann jens")?.endDate).toEqual(new Date("2025-10-31T00:00:00Z"));
    expect(leaseOf(plan, "sophie wagner")?.unitKey).toBe("1og links");
    expect(plan.issues.filter((i) => i.kind === "OVERLAP")).toHaveLength(0);
  });

  it("does not guess Yilmaz's rent: rent unknown + exactly one CONFLICT issue", () => {
    expect(leaseOf(plan, "ahmet yilmaz")?.initialRent).toBeNull();
    expect(plan.issues).toHaveLength(1);
    expect(plan.issues[0].kind).toBe("CONFLICT");
  });

  it("attaches the tax notice to Hauptstraße 5 without creating units", () => {
    const haupt = plan.properties.find((p) => p.key === "hauptstrasse 5 64283")!;
    const scanId = SAMPLE.find((d) => d.filename.startsWith("Scan"))!.id;
    expect(haupt.documentIds).toContain(scanId);
  });

  it("gives the same result whatever order the documents arrive in", () => {
    // Reverse the order AND renumber, as if they had been uploaded the other way round.
    const reversed = [...SAMPLE].reverse().map((d, i) => ({ ...d, id: i + 1 }));
    const other = reconcile(reversed);
    const summary = (p: typeof plan) =>
      p.leases
        .map((l) => `${l.key} ${l.initialRent} ${l.endDate?.toISOString()} ${l.rentChanges.length}`)
        .sort();
    expect(summary(other)).toEqual(summary(plan));
    expect(other.issues.map((i) => i.fingerprint)).toEqual(plan.issues.map((i) => i.fingerprint));
  });
});

describe("reconcile flags instead of guessing", () => {
  it("flags a rent increase whose lease is unknown", () => {
    const plan = reconcile([
      doc("Mieterhoehung.pdf", {
        docType: "rent_increase",
        propertyAddress: "Lindenstraße 12, 63065 Offenbach",
        tenantNames: ["Erika Unbekannt"],
        newColdRent: 900,
        effectiveFrom: "2026-01-01",
      }),
    ]);
    expect(plan.issues.map((i) => i.kind)).toEqual(["UNMATCHED"]);
    expect(plan.leases).toHaveLength(0);
  });

  it("flags two documents that disagree on the rent of the same lease", () => {
    const base = {
      docType: "lease" as const,
      propertyAddress: "Hauptstraße 5, 64283 Darmstadt",
      unitLabel: "Wohnung 1",
      tenantNames: ["Petra Schmidt"],
      leaseStart: "2020-06-01",
    };
    const plan = reconcile([doc("a.pdf", { ...base, coldRent: 560 }), doc("b.pdf", { ...base, coldRent: 590 })]);
    expect(plan.leases[0].initialRent).toBeNull();
    expect(plan.issues.map((i) => i.kind)).toEqual(["CONFLICT"]);
  });

  it("flags a new lease while the previous one on the same unit has no end", () => {
    const lease = (name: string, start: string) =>
      doc(`${name}.pdf`, {
        docType: "lease",
        propertyAddress: "Lindenstraße 12, 63065 Offenbach",
        unitLabel: "1. OG links",
        tenantNames: [name],
        leaseStart: start,
        coldRent: 700,
      });
    const plan = reconcile([lease("Jens Hoffmann", "2018-03-01"), lease("Sophie Wagner", "2025-11-01")]);
    expect(plan.issues.map((i) => i.kind)).toEqual(["OVERLAP"]);
  });

  it("flags a lease without a start date and leaves it out", () => {
    const plan = reconcile([
      doc("x.pdf", {
        docType: "lease",
        propertyAddress: "Hauptstraße 5, 64283 Darmstadt",
        unitLabel: "Wohnung 3",
        tenantNames: ["Max Muster"],
        coldRent: 500,
      }),
    ]);
    expect(plan.leases).toHaveLength(0);
    expect(plan.issues.map((i) => i.kind)).toEqual(["MISSING"]);
  });

  it("turns a failed document into an issue", () => {
    const plan = reconcile([
      { id: 99, filename: "broken.pdf", status: "FAILED", error: "AI timeout", extraction: null },
    ]);
    expect(plan.issues.map((i) => i.kind)).toEqual(["FAILED"]);
  });
});
