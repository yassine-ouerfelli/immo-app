import { describe, expect, it } from "vitest";
import fixtures from "./__fixtures__/extractions.json";
import { ExtractionSchema, type Extraction } from "./extraction";
import { buildPortfolio, isIsoDate, type SourceDoc } from "./reconcile";
import { currentLease, rentOn } from "./rent";

// The ten real AI answers for the sample documents, as SourceDocs with ids 1..10.
const allDocs: SourceDoc[] = Object.entries(fixtures).map(([filename, extraction], index) => ({
  id: index + 1,
  filename,
    extraction: ExtractionSchema.parse(extraction),
}));
const without = (...filenames: string[]) => allDocs.filter((d) => !filenames.includes(d.filename));

const TODAY = "2026-11-25";

function find(plan: ReturnType<typeof buildPortfolio>, street: string, unitLabel: string) {
  const property = plan.properties.find((p) => p.address.startsWith(street));
  const unit = property?.units.find((u) => u.label === unitLabel);
  return { property, unit };
}

describe("buildPortfolio with the ten sample documents", () => {
  const plan = buildPortfolio(allDocs);

  it("creates exactly 2 buildings, 5 units and 6 leases", () => {
    expect(plan.properties.map((p) => p.address)).toEqual([
      "Hauptstraße 5, 64283 Darmstadt",
      "Lindenstraße 12, 63065 Offenbach am Main",
    ]);
    const units = plan.properties.flatMap((p) => p.units);
    expect(units).toHaveLength(5);
    expect(units.flatMap((u) => u.leases)).toHaveLength(6);
  });

  it("merges the Becker original and its copy into one lease with two sources", () => {
    const { unit } = find(plan, "Lindenstraße 12", "EG rechts");
    expect(unit?.leases).toHaveLength(1);
    expect(unit?.leases[0].sourceDocumentIds).toHaveLength(2);
  });

  it("applies Müller's rent increase: 720 € before July 2025, 780 € today", () => {
    const { unit } = find(plan, "Lindenstraße 12", "EG links");
    const lease = unit!.leases[0];
    expect(rentOn(lease, "2025-06-30")).toBe(720);
    expect(rentOn(lease, TODAY)).toBe(780);
  });

  it("ends Hoffmann's lease and makes Wagner the current tenant of 1. OG links", () => {
    const { unit } = find(plan, "Lindenstraße 12", "1. OG links");
    expect(unit?.leases.map((l) => [l.tenants[0].name, l.endDate])).toEqual([
      ["Jens Hoffmann", "2025-10-31"],
      ["Sophie Wagner", null],
    ]);
    const current = currentLease(unit!.leases, TODAY);
    expect(current?.tenants[0].name).toBe("Sophie Wagner");
    expect(rentOn(current!, TODAY)).toBe(820);
  });

  it("keeps Yilmaz's rent unclear and reports exactly one open issue for it", () => {
    const { unit } = find(plan, "Hauptstraße 5", "Wohnung Nr. 2 (Obergeschoss)");
    expect(unit?.leases[0].initialRent).toBeNull();
    expect(plan.issues).toHaveLength(1);
    expect(plan.issues[0].kind).toBe("CONFLICT");
    expect(plan.issues[0].message).toContain("750");
    expect(plan.issues[0].message).toContain("780");
  });

  it("attaches the property-tax scan to Hauptstraße 5", () => {
    const { property } = find(plan, "Hauptstraße 5", "Wohnung Nr. 1 (Erdgeschoss)");
    const scan = allDocs.find((d) => d.filename === "Scan_Grundsteuer_2026.pdf")!;
    expect(property?.documentIds).toEqual([scan.id]);
  });

  it("gives the same result whatever order the documents arrive in", () => {
    const reversed = buildPortfolio([...allDocs].reverse());
    const strip = (p: typeof plan) =>
      JSON.stringify(p.properties.map((x) => ({ ...x, units: x.units.map((u) => ({ ...u, leases: u.leases.map((l) => ({ ...l, sourceDocumentIds: [...l.sourceDocumentIds].sort() })) })) })));
    expect(strip(reversed)).toBe(strip(plan));
    expect(reversed.issues.map((i) => i.fingerprint)).toEqual(plan.issues.map((i) => i.fingerprint));
  });
});

describe("buildPortfolio when documents are missing", () => {
  it("flags an overlap when Hoffmann's termination was never uploaded", () => {
    const plan = buildPortfolio(without("Kuendigungsbestaetigung_Hoffmann.pdf"));
    expect(plan.issues.map((i) => i.kind)).toContain("OVERLAP");
  });

  it("flags a rent increase whose lease was never uploaded, instead of inventing a lease", () => {
    const plan = buildPortfolio(without("Mietvertrag_Mueller.pdf"));
    expect(plan.issues.map((i) => i.kind)).toContain("UNMATCHED");
    expect(find(plan, "Lindenstraße 12", "EG links").unit).toBeUndefined();
  });

  it("does not place a lease that has no start date", () => {
    const broken = allDocs.map((d) =>
      d.filename === "Mietvertrag_Schmidt.pdf" ? { ...d, extraction: { ...d.extraction, leaseStart: "01.06.2020" } } : d,
    );
    const plan = buildPortfolio(broken);
    expect(plan.issues.some((i) => i.kind === "MISSING" && i.message.includes("start date"))).toBe(true);
    expect(find(plan, "Hauptstraße 5", "Wohnung Nr. 1 (Erdgeschoss)").unit).toBeUndefined();
  });
});

describe("buildPortfolio with a contradictory rent increase", () => {
  // The letter says 590 €, its table says 600 € → the AI leaves the amount empty and reports a conflict
  const schmidtIncrease: SourceDoc = {
    id: 98,
    filename: "Mieterhoehung_Schmidt_2026.pdf",
    extraction: ExtractionSchema.parse({
      ...fixtures["Mieterhoehung_Mueller_2025.pdf"],
      propertyAddress: "Hauptstraße 5, 64283 Darmstadt",
      unitLabel: "Wohnung Nr. 1 (Erdgeschoss)",
      tenantNames: ["Petra Schmidt"],
      newColdRent: null,
      effectiveFrom: "2026-02-01",
      // Written the way the real AI wrote them
      conflicts: [{ field: "newColdRent", values: ["590,00 EUR", "600,00 €"], note: "Text says 590 €, table says 600 €" }],
    }),
  };

  it("reports a conflict with both amounts, not a missing value", () => {
    const plan = buildPortfolio([...allDocs, schmidtIncrease]);
    const forDoc = plan.issues.filter((i) => i.documentIds.includes(98));

    expect(forDoc.map((i) => i.kind)).toEqual(["CONFLICT"]);
    // \s also matches the non-breaking space Intl puts before "€"
    expect(forDoc[0].title).toMatch(/^New cold rent: 590,00\s€ or 600,00\s€\?$/);

  });

  it("keeps the old rent before the increase and makes it unclear from the effective date on", () => {
    const plan = buildPortfolio([...allDocs, schmidtIncrease]);
    const schmidt = find(plan, "Hauptstraße 5", "Wohnung Nr. 1 (Erdgeschoss)").unit!.leases[0];
    expect(rentOn(schmidt, "2026-01-31")).toBe(560);
    expect(rentOn(schmidt, "2026-02-01")).toBeNull(); // 590 or 600: not guessed, and not the old 560 either
    expect(rentOn(schmidt, TODAY)).toBeNull();
  });

  it("does not change today's rent when the contradictory increase is still in the future", () => {
    const future = { ...schmidtIncrease, extraction: { ...schmidtIncrease.extraction, effectiveFrom: "2027-02-01" } };
    const plan = buildPortfolio([...allDocs, future]);
    const schmidt = find(plan, "Hauptstraße 5", "Wohnung Nr. 1 (Erdgeschoss)").unit!.leases[0];
    expect(rentOn(schmidt, TODAY)).toBe(560);
    expect(rentOn(schmidt, "2027-02-01")).toBeNull();
  });
});

describe("buildPortfolio with an unknown document type", () => {
  const utilityBill: SourceDoc = {
    id: 99,
    filename: "Nebenkosten_2025.pdf",
    extraction: ExtractionSchema.parse({
      ...fixtures["Scan_Grundsteuer_2026.pdf"],
      docType: "other",
      notes: "Utility bill (Nebenkostenabrechnung) for Lindenstraße 12, 2025",
    }),
  };

  it("does not change the portfolio and explains the document in the open issue", () => {
    const plan = buildPortfolio([...allDocs, utilityBill]);
    expect(plan.properties).toEqual(buildPortfolio(allDocs).properties);

    const issue = plan.issues.find((i) => i.documentIds.includes(99));
    expect(issue?.kind).toBe("UNMATCHED");
    expect(issue?.message).toContain("Utility bill (Nebenkostenabrechnung)");
  });
});

describe("buildPortfolio with a second letter for the same lease", () => {
  const termination = allDocs.find((d) => d.filename === "Kuendigungsbestaetigung_Hoffmann.pdf")!;
  const increase = allDocs.find((d) => d.filename === "Mieterhoehung_Mueller_2025.pdf")!;
  // A second file with the same content, or with one value changed.
  const copyOf = (doc: SourceDoc, change: Partial<Extraction> = {}): SourceDoc => ({
    id: 99,
    filename: "second_letter.pdf",
    extraction: { ...doc.extraction, ...change },
  });
  const leaseOf = (plan: ReturnType<typeof buildPortfolio>, tenant: string) =>
    plan.properties.flatMap((p) => p.units).flatMap((u) => u.leases).find((l) => l.tenants[0].name === tenant)!;
  const newIssues = (plan: ReturnType<typeof buildPortfolio>) =>
    plan.issues.filter((i) => i.documentIds.includes(99));

  it("accepts the same termination twice without an issue", () => {
    const plan = buildPortfolio([...allDocs, copyOf(termination)]);
    expect(leaseOf(plan, "Jens Hoffmann").endDate).toBe("2025-10-31");
    expect(newIssues(plan)).toHaveLength(0);
  });

  it("flags two terminations with different end dates instead of overwriting", () => {
    const plan = buildPortfolio([...allDocs, copyOf(termination, { leaseEnd: "2025-12-31" })]);
    expect(leaseOf(plan, "Jens Hoffmann").endDate).toBe("2025-10-31");
    expect(newIssues(plan).map((i) => i.kind)).toContain("CONFLICT");
  });

  it("stores the same rent increase only once", () => {
    const plan = buildPortfolio([...allDocs, copyOf(increase)]);
    expect(leaseOf(plan, "Anna Müller").rentChanges).toHaveLength(1);
    expect(newIssues(plan)).toHaveLength(0);
  });

  it("flags two different new rents for the same day and makes the rent unclear from then on", () => {
    const plan = buildPortfolio([...allDocs, copyOf(increase, { newColdRent: 800 })]);
    const mueller = leaseOf(plan, "Anna Müller");
    expect(mueller.rentChanges.map((c) => c.amount)).toEqual([null]); // 780 or 800: not guessed
    expect(rentOn(mueller, "2025-06-30")).toBe(720);
    expect(rentOn(mueller, TODAY)).toBeNull();
    expect(newIssues(plan).map((i) => i.kind)).toContain("CONFLICT");
  });
});

describe("isIsoDate", () => {
  it("accepts real YYYY-MM-DD dates only", () => {
    expect(isIsoDate("2021-04-01")).toBe(true);
    expect(isIsoDate("01.04.2021")).toBe(false);
    expect(isIsoDate("2021-02-30")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});
