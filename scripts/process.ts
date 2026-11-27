// path used : save PDFs → extraction → rebuild portfolio → print it.
//
//   npm run process                                         → all PDFs in sample-documents/, read by the AI
//   npm run process -- sample-documents/MV_Becker_2019.pdf  → just one file
//
// Options (can be combined, in any order):
//   --fixtures  Don't call the AI. Use the hand-written extractions from
//               src/lib/__fixtures__/extractions.json instead. Free, and the same every time:
//               good for testing the database part and the UI.
//   --reset     Delete all documents and the portfolio first, then start from zero.
//
// Without --reset, documents already processed (same file hash, status DONE) are NOT
// sent to the AI again, so running it twice only costs money the first time.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { applyFixture, processDocument, saveDocument } from "../src/lib/documents";
import { getIssues, getPortfolio } from "../src/lib/queries";
import { rebuildPortfolio } from "../src/lib/rebuild";

const euro = (n: number | null) => (n === null ? "⚠ unclear" : `${n.toFixed(2)} €`);



async function main() {
  const args = process.argv.slice(2);
  const useFixtures = args.includes("--fixtures");
  const reset = args.includes("--reset");
  const unknown = args.filter((a) => a.startsWith("--") && !["--fixtures", "--reset"].includes(a));
  if (unknown.length > 0) throw new Error(`Unknown option ${unknown.join(", ")}. Use --fixtures and/or --reset.`);

  const fileArgs = args.filter((a) => !a.startsWith("--"));
  const files =
    fileArgs.length > 0
      ? fileArgs
      : fs
          .readdirSync("sample-documents")
          .filter((f) => f.toLowerCase().endsWith(".pdf"))
          .map((f) => path.join("sample-documents", f));

  if (reset) {
    // Portfolio first (it points to documents), then the documents themselves.
    await prisma.$transaction([
      prisma.openIssue.deleteMany(),
      prisma.rentChange.deleteMany(),
      prisma.lease.deleteMany(),
      prisma.unit.deleteMany(),
      prisma.property.deleteMany(),
      prisma.tenant.deleteMany(),
      prisma.document.deleteMany(),
    ]);
    console.log("reset: all documents and portfolio data deleted\n");
  }
  if (useFixtures) console.log("fixtures mode: no AI calls, extractions come from __fixtures__/extractions.json\n");

  for (const file of files) {
    const { document, duplicate } = await saveDocument({
      filename: path.basename(file),
      mimeType: "application/pdf",
      data: fs.readFileSync(file),
    });
    // Never replace a real AI result with fixture data
    if (useFixtures && duplicate && document.status === "DONE" && document.model !== "fixture") {
      console.log(`skip  ${document.filename} (already read by the AI)`);
      continue;
    }
    if (useFixtures) {
      const done = await applyFixture(document.id, document.filename);
      console.log(
        `${done.status.padEnd(5)} ${done.filename}` +
          (done.status === "DONE" ? `  → ${done.docType} (fixture)` : `  → ${done.error}`),
      );
      continue;
    }
    // Skip files the AI already read. Fixture data does not count: the AI reads those for real.
    if (duplicate && document.status === "DONE" && document.model !== "fixture") {
      console.log(`skip  ${document.filename} (already processed)`);
      continue;
    }
    const done = await processDocument(document.id);
    console.log(
      `${done.status.padEnd(5)} ${done.filename}` +
        (done.status === "DONE" ? `  → ${done.docType}, $${Number(done.costUsd).toFixed(4)}` : `  → ${done.error}`),
    );
  }

  const plan = await rebuildPortfolio();
  const units = plan.properties.flatMap((p) => p.units);
  const leases = units.flatMap((u) => u.leases);
  const tenants = new Set(leases.flatMap((l) => l.tenants.map((t) => t.key)));
  console.log(
    `\nRebuilt: ${plan.properties.length} properties, ${units.length} units, ` +
      `${tenants.size} tenants, ${leases.length} leases, ${plan.issues.length} open issues\n`,
  );

  for (const p of await getPortfolio()) {
    console.log(p.address);
    for (const u of p.units) {
      const c = u.current;
      console.log(
        `  ${u.label.padEnd(30)} ` +
          (c ? `${c.tenants.join(", ").padEnd(16)} since ${c.startDate}  ${euro(c.rent)}` : "vacant"),
      );
    }
  }

  const issues = await getIssues();
  if (issues.length > 0) {
    console.log("\nOpen issues:");
    for (const i of issues) console.log(`  [${i.kind}] ${i.title}${i.context ? ` (${i.context})` : ""}`);
  }
}

main().finally(() => prisma.$disconnect());
