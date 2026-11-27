// READ side of the portfolio, for the UI and the scripts.
// The rent is calculated here from the stored rent changes, never stored itself.

import { cache } from "react";
import { prisma } from "./db";
import { currentLease, lastRentChange, rentOn, todayIso, toIsoDate } from "./rent";

/**
 * Everything the portfolio page needs, as plain JSON-friendly objects.
 * `date` = which day to look at, "YYYY-MM-DD" (default today). The rent is calculated, not stored.
 */
// cache(): several components on one page can call it, the database is asked only once
export const getPortfolio = cache(async (date: string = todayIso()) => {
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
              documents: { select: { id: true, filename: true, docType: true } },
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
    // All documents this property was built from (its own + those of its leases), each once
    documentCount: new Set([
      ...p.documents.map((d) => d.id),
      ...p.units.flatMap((u) => u.leases.flatMap((l) => l.documents.map((d) => d.id))),
    ]).size,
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
          amount: c.amount === null ? null : Number(c.amount),
          sourceDocumentId: c.sourceDocumentId,
        })),
        documents: l.documents,
      }));
      const current = currentLease(leases, date);
      const earlier = current ? leases.filter((l) => l.startDate < current.startDate) : [];
      const previous = earlier[earlier.length - 1] ?? null;
      return {
        id: u.id,
        label: u.label,
        current: current && { ...current, rent: rentOn(current, date), rentSource: rentSourceOf(current, date) },
        previous,
        lastIncrease: current ? lastRentChange(current, date) : null,
        history: leases,
      };
    }),
  }));
});

type SourceFile = { id: number; filename: string; docType: string | null };
type LeaseWithSources = {
  rentChanges: { effectiveFrom: string; sourceDocumentId: number | null }[];
  documents: SourceFile[];
};

/**
 * The document the rent on `date` comes from: the last rent change that already applies,
 * otherwise the lease contract itself.
 */
function rentSourceOf(lease: LeaseWithSources, date: string): SourceFile | null {
  const applied = lease.rentChanges
    .filter((c) => c.effectiveFrom <= date)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  const lastChangeDoc = applied[applied.length - 1]?.sourceDocumentId;
  if (lastChangeDoc) return lease.documents.find((d) => d.id === lastChangeDoc) ?? null;

  return lease.documents.find((d) => d.docType === "lease") ?? null;
}

export type PortfolioProperty = Awaited<ReturnType<typeof getPortfolio>>[number];
export type PortfolioUnit = PortfolioProperty["units"][number];

export async function getIssues() {
  const rows = await prisma.openIssue.findMany({
    orderBy: { kind: "asc" },
    include: { documents: { select: { id: true, filename: true } } },
  });
  return rows.map((r) => {
    // `details` is a JSON column written by rebuild.ts: { title, context }
    const details = (r.details ?? {}) as { title?: string; context?: string | null };
    return {
      id: r.id,
      kind: r.kind,
      title: details.title ?? r.message,
      context: details.context ?? null,
      message: r.message,
      documents: r.documents,
    };
  });
}

export type PortfolioIssue = Awaited<ReturnType<typeof getIssues>>[number];

export async function getIssueCount() {
  return prisma.openIssue.count();
}

/** Number of documents and total AI cost, for the sidebar */
export async function getDocumentStats() {
  const result = await prisma.document.aggregate({ _count: true, _sum: { costUsd: true } });
  return { count: result._count, totalCostUsd: Number(result._sum.costUsd ?? 0) };
}

/** Uploaded documents with status and cost (without the PDF bytes). */
export async function getDocuments() {
  const rows = await prisma.document.findMany({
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
  // Decimal → number, so it can be added up and formatted
  return rows.map((r) => ({ ...r, costUsd: r.costUsd === null ? null : Number(r.costUsd) }));
}

export type DocumentItem = Awaited<ReturnType<typeof getDocuments>>[number];
