// test the extractçion functions that connects to claude
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { extractDocument } from "../src/lib/extraction";

async function main() {
  const args = process.argv.slice(2);
  const files =
    args.length > 0
      ? args
      : fs
          .readdirSync("sample-documents")
          .filter((f) => f.endsWith(".pdf"))
          .map((f) => path.join("sample-documents", f));

  let totalCost = 0;
  for (const file of files) {
    console.log(`\n=== ${path.basename(file)}`);
    try {
      const result = await extractDocument(fs.readFileSync(file));
      console.log(JSON.stringify(result.extraction, null, 2));
      console.log(
        `model ${result.model} · ${result.inputTokens} in / ${result.outputTokens} out · $${result.costUsd.toFixed(4)}`,
      );
      totalCost += result.costUsd;
    } catch (e) {
      console.log("FAILED:", (e as Error).message);
    }
  }
  console.log(
    `\nTotal: $${totalCost.toFixed(4)} for ${files.length} documents, ` +
      `average $${(totalCost / files.length).toFixed(4)} per document`,
  );
}

main();