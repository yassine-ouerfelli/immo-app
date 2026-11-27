import { prisma } from "@/lib/db";
import { deleteDocument } from "@/lib/documents";

/** "/api/documents/7" → 7, or null if the id is not a number */
async function documentIdFrom(ctx: RouteContext<"/api/documents/[id]">) {
  const id = Number((await ctx.params).id);
  return Number.isInteger(id) ? id : null;
}

// GET /api/documents/7 → the original PDF, opened in the browser's PDF viewer
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const documentId = await documentIdFrom(ctx);
  if (documentId === null) {
    return Response.json({ error: "Invalid document id" }, { status: 400 });
  }

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { filename: true, mimeType: true, data: true },
  });
  if (!doc) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mimeType,
      // inline = show in the browser; filename* keeps umlauts in the name when downloading
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// DELETE /api/documents/7 → remove the document and rebuild the portfolio without it
export async function DELETE(_request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const documentId = await documentIdFrom(ctx);
  if (documentId === null) {
    return Response.json({ error: "Invalid document id" }, { status: 400 });
  }

  const exists = await prisma.document.findUnique({ where: { id: documentId }, select: { id: true } });
  if (!exists) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  await deleteDocument(documentId);
  return Response.json({ deleted: documentId });
}
