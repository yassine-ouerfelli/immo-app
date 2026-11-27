// Storing uploaded files and running the AI on them.
// Used by the ingest script now, and by the upload API route in Part 5.

import { createHash } from "node:crypto";
import fixtures from "./__fixtures__/extractions.json";
import { friendlyError } from "./aiErrors";
import { prisma } from "./db";
import { ExtractionSchema, extractDocument } from "./extraction";
import { rebuildPortfolio } from "./rebuild";

export function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}
export async function saveDocument(file: { filename: string; mimeType: string; data: Buffer }) {
  const hash = sha256(file.data);
  const existing = await prisma.document.findUnique({ where: { sha256: hash } });
  if (existing) return { document: existing, duplicate: true };

  const document = await prisma.document.create({
    data: {
      filename: file.filename,
      mimeType: file.mimeType,
      sha256: hash,
      data: new Uint8Array(file.data),
    },
  });
  return { document, duplicate: false };
}

export async function processDocument(id: number) {
  const doc = await prisma.document.update({
    where: { id },
    data: { status: "PROCESSING", error: null },
  });

  try {
    const result = await extractDocument(Buffer.from(doc.data));
    return await prisma.document.update({
      where: { id },
      data: {
        status: "DONE",
        docType: result.extraction.docType,
        extraction: result.extraction,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        costUsd: result.costUsd,
        processedAt: new Date(),
      },
    });
  } catch (e) {
    console.error(`Document ${id} failed:`, e); // full details stay in the terminal
    return prisma.document.update({
      where: { id },
      data: { status: "FAILED", error: friendlyError(e), processedAt: new Date() },
    });
  }
}
/**
 * Remove a document for good, then rebuild the portfolio without it.
 * Its links to leases, properties and issues disappear with it; the rebuild recomputes everything.
 */
export async function deleteDocument(id: number) {
  await prisma.document.delete({ where: { id } });
  await rebuildPortfolio();
}

/** Test mode: store the hand-written extraction instead of asking the AI. */
export async function applyFixture(id: number, filename: string) {
  const fixture = (fixtures as Record<string, unknown>)[filename];
  if (!fixture) {
    return prisma.document.update({
      where: { id },
      data: { status: "FAILED", error: "No fixture for this file", processedAt: new Date() },
    });
  }

  // Same Zod check as for real AI answers
  const extraction = ExtractionSchema.parse(fixture);
  return prisma.document.update({
    where: { id },
    data: {
      status: "DONE",
      error: null,
      docType: extraction.docType,
      extraction,
      model: "fixture",
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      processedAt: new Date(),
    },
  });
}