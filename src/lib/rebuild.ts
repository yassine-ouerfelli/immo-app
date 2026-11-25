// WRITE side of the portfolio:
//   rebuildPortfolio() → load all documents, run reconcile(), replace the derived tables

import { prisma } from "./db";
import type { Extraction } from "./extraction";
import { reconcile, type DocInput, type PortfolioPlan } from "./reconcile";

/**
 * Throw away the derived tables and build them again from ALL documents.
 * Runs in one transaction: either everything is replaced, or nothing changes.
 */
export async function rebuildPortfolio(): Promise<PortfolioPlan> {
  const rows = await prisma.document.findMany({
    select: { id: true, filename: true, status: true, error: true, extraction: true },
  });
  const docs: DocInput[] = rows.map((r) => ({
    ...r,
    // The JSON column was validated with Zod before it was saved (see documents.ts).
    extraction: r.extraction as unknown as Extraction | null,
  }));

  const plan = reconcile(docs);

  await prisma.$transaction(async (tx) => {
    // 1. Delete the old portfolio. Children first; join-table rows go automatically.
    await tx.openIssue.deleteMany();
    await tx.rentChange.deleteMany();
    await tx.lease.deleteMany();
    await tx.unit.deleteMany();
    await tx.property.deleteMany();
    await tx.tenant.deleteMany();

    // 2. Properties. Remember key → new database id for the next steps.
    const propertyIds = new Map<string, number>();
    for (const p of plan.properties) {
      const row = await tx.property.create({
        data: {
          address: p.address,
          normalizedKey: p.key,
          documents: { connect: p.documentIds.map((id) => ({ id })) },
        },
      });
      propertyIds.set(p.key, row.id);
    }

    // 3. Units
    const unitIds = new Map<string, number>();
    for (const u of plan.units) {
      const row = await tx.unit.create({
        data: { label: u.label, normalizedKey: u.key, propertyId: propertyIds.get(u.propertyKey)! },
      });
      unitIds.set(`${u.propertyKey}|${u.key}`, row.id);
    }

    // 4. Tenants
    const tenantIds = new Map<string, number>();
    for (const t of plan.tenants) {
      const row = await tx.tenant.create({ data: { name: t.name, normalizedName: t.key } });
      tenantIds.set(t.key, row.id);
    }

    // 5. Leases with their tenants, source documents and rent changes
    for (const l of plan.leases) {
      await tx.lease.create({
        data: {
          unitId: unitIds.get(`${l.propertyKey}|${l.unitKey}`)!,
          startDate: l.startDate,
          endDate: l.endDate,
          initialRent: l.initialRent,
          tenants: { connect: l.tenantKeys.map((k) => ({ id: tenantIds.get(k)! })) },
          documents: { connect: l.documentIds.map((id) => ({ id })) },
          rentChanges: {
            create: l.rentChanges.map((c) => ({
              effectiveFrom: c.effectiveFrom,
              amount: c.amount,
              sourceDocumentId: c.documentId,
            })),
          },
        },
      });
    }

    // 6. Open issues
    for (const i of plan.issues) {
      await tx.openIssue.create({
        data: {
          kind: i.kind,
          message: i.message,
          fingerprint: i.fingerprint,
          details: i.details as object | undefined,
          documents: { connect: i.documentIds.map((id) => ({ id })) },
        },
      });
    }
  });

  return plan;
}
