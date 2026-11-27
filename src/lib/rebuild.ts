// WRITE side of the portfolio:
//   rebuildPortfolio() → load all documents, run buildPortfolio(), replace the derived tables

import { prisma } from "./db";
import type { Extraction } from "./extraction";
import { buildPortfolio, type PlannedIssue, type PortfolioPlan, type SourceDoc } from "./reconcile";
import { fromIsoDate } from "./rent";

/**
 * Throw away the derived tables and build them again from ALL documents.
 * Runs in one transaction: either everything is replaced, or nothing changes.
 */
export async function rebuildPortfolio(): Promise<PortfolioPlan> {
  // Sorted by id = upload order, so "the first document wins" in a conflict means "first uploaded".
  const rows = await prisma.document.findMany({
    orderBy: { id: "asc" },
    select: { id: true, filename: true, status: true, error: true, extraction: true },
  });

  // Documents the AI read successfully go into buildPortfolio().
  const docs: SourceDoc[] = rows
    .filter((r) => r.status === "DONE" && r.extraction !== null)
    // The JSON column was validated with Zod before it was saved (see documents.ts).
    .map((r) => ({ id: r.id, filename: r.filename, extraction: r.extraction as unknown as Extraction }));

  // Documents that could not be read become an open item, so they don't disappear silently.
  const failedIssues: PlannedIssue[] = rows
    .filter((r) => r.status === "FAILED")
    .map((r) => ({
      kind: "FAILED",
      title: "Document could not be read",
      context: r.filename,
      message: r.error ?? "Unknown error",
      fingerprint: `failed:${r.filename}`,
      documentIds: [r.id],
    }));

  const built = buildPortfolio(docs);
  const plan: PortfolioPlan = { ...built, issues: [...failedIssues, ...built.issues] };

  // Every lease lists its tenants. Collect each person once (same normalized name = same person).
  const tenants = new Map<string, string>(); // key → display name
  for (const lease of plan.properties.flatMap((p) => p.units).flatMap((u) => u.leases)) {
    for (const t of lease.tenants) if (!tenants.has(t.key)) tenants.set(t.key, t.name);
  }

  await prisma.$transaction(async (tx) => {
    // 1. Delete the old portfolio. Children first; join-table rows go automatically.
    await tx.openIssue.deleteMany();
    await tx.rentChange.deleteMany();
    await tx.lease.deleteMany();
    await tx.unit.deleteMany();
    await tx.property.deleteMany();
    await tx.tenant.deleteMany();

    // 2. Tenants. Remember key → new database id, for linking them to leases.
    const tenantIds = new Map<string, number>();
    for (const [key, name] of tenants) {
      const row = await tx.tenant.create({ data: { name, normalizedName: key } });
      tenantIds.set(key, row.id);
    }

    // 3. The tree: property → units → leases (with tenants, sources and rent changes).
    for (const p of plan.properties) {
      const property = await tx.property.create({
        data: {
          address: p.address,
          normalizedKey: p.key,
          documents: { connect: p.documentIds.map((id) => ({ id })) },
        },
      });

      for (const u of p.units) {
        const unit = await tx.unit.create({
          data: { label: u.label, normalizedKey: u.key, propertyId: property.id },
        });

        for (const l of u.leases) {
          await tx.lease.create({
            data: {
              unitId: unit.id,
              startDate: fromIsoDate(l.startDate),
              endDate: l.endDate === null ? null : fromIsoDate(l.endDate),
              initialRent: l.initialRent,
              tenants: { connect: l.tenants.map((t) => ({ id: tenantIds.get(t.key)! })) },
              documents: { connect: [...new Set(l.sourceDocumentIds)].map((id) => ({ id })) },
              rentChanges: {
                create: l.rentChanges.map((c) => ({
                  effectiveFrom: fromIsoDate(c.effectiveFrom),
                  amount: c.amount,
                  sourceDocumentId: c.sourceDocumentId,
                })),
              },
            },
          });
        }
      }
    }

    // 4. Open issues
    for (const i of plan.issues) {
      await tx.openIssue.create({
        data: {
          kind: i.kind,
          message: i.message,
          // Title and context go into the existing JSON column, so no migration is needed
          details: { title: i.title, context: i.context ?? null },
          fingerprint: i.fingerprint,
          documents: { connect: [...new Set(i.documentIds)].map((id) => ({ id })) },
        },
      });
    }
  });

  return plan;
}
