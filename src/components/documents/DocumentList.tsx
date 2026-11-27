import { connection } from "next/server";
import { formatUsd, plural } from "@/lib/format";
import { getDocuments } from "@/lib/queries";
import { AutoRefresh } from "./AutoRefresh";
import { DocumentRow } from "./DocumentRow";

export async function DocumentList() {
  await connection();
  const documents = await getDocuments();

  if (documents.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-line bg-white p-10 text-center text-sm text-muted">
        No documents yet. Upload some PDFs first.
      </div>
    );
  }

  const totalCost = documents.reduce((sum, d) => sum + (d.costUsd ?? 0), 0);
  const stillRunning = documents.some((d) => d.status === "PENDING" || d.status === "PROCESSING");

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-line bg-white shadow-sm">
      <AutoRefresh active={stillRunning} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-5 py-3 font-medium">File</th>
              <th className="px-5 py-3 font-medium">Type</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Uploaded</th>
              <th className="px-5 py-3 text-right font-medium">Cost</th>
              <th className="px-3 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => (
              <DocumentRow key={d.id} document={d} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line bg-canvas/60 px-5 py-3 text-right text-sm text-muted">
        {plural(documents.length, "file")} · total AI cost{" "}
        <span className="font-semibold text-ink">{formatUsd(totalCost)}</span>
      </p>
    </div>
  );
}
