// READ side of the portfolio, for the UI and the scripts.
// The rent is calculated here from the stored rent changes, never stored itself.

import { prisma } from "./db";
import { currentLease, rentOn, todayIso, toIsoDate } from "./rent";

/**
 * Everything the portfolio page needs, as plain JSON-friendly objects.
 * `date` = which day to look at, "YYYY-MM-DD" (default today). The rent is calculated, not stored.
 */
export async function getPortfolio(date: string = todayIso()) {
  const properties = await prisma.property.findMany({
    orderBy: { address: "asc" },
    include: {
      documents: { select: { id: true, filename: true, docType: true } },
      units: {
        orderBy: { label: "asc" },
        include: {
          leases: {
            orderBy: { startDate: "asc" },
            include: {
              tenants: true,
              rentChanges: { orderBy: { effectiveFrom: "asc" } },
              documents: { select: { id: true, filename: true } },
            },
          },
        },
      },
    },
  });

  return properties.map((p) => ({
    id: p.id,
    address: p.address,
    documents: p.documents,
    units: p.units.map((u) => {
      // Prisma returns money as Decimal objects and dates as Date objects.
      // Convert to numbers and "YYYY-MM-DD" text, which is what the rent logic works with.
      const leases = u.leases.map((l) => ({
        id: l.id,
        tenants: l.tenants.map((t) => t.name),
        startDate: toIsoDate(l.startDate),
        endDate: l.endDate === null ? null : toIsoDate(l.endDate),
        initialRent: l.initialRent === null ? null : Number(l.initialRent),
        rentChanges: l.rentChanges.map((c) => ({
          effectiveFrom: toIsoDate(c.effectiveFrom),
          amount: Number(c.amount),
        })),
        documents: l.documents,
      }));
      const current = currentLease(leases, date);
      return {
        id: u.id,
        label: u.label,
        current: current && { ...current, rent: rentOn(current, date) },
        history: leases,
      };
    }),
  }));
}

export async function getIssues() {
  return prisma.openIssue.findMany({
    orderBy: { kind: "asc" },
    include: { documents: { select: { id: true, filename: true } } },
  });
}

/** Uploaded documents with status and cost, for the upload page (without the PDF bytes). */
export async function getDocuments() {
  return prisma.document.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      filename: true,
      status: true,
      error: true,
      docType: true,
      costUsd: true,
      createdAt: true,
      processedAt: true,
    },
  });
}
