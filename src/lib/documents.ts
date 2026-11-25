// Storing uploaded files and running the AI on them.
// Used by the ingest script now, and by the upload API route in Part 5.

import { createHash } from "node:crypto";
import { prisma } from "./db";
import { extractDocument } from "./extraction";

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
    return prisma.document.update({
      where: { id },
      data: { status: "FAILED", error: (e as Error).message, processedAt: new Date() },
    });
  }
}
