import Link from "next/link";
import { formatUsd, plural } from "@/lib/format";
import type { FileState } from "./FileRow";

export type RebuildResult = { properties: number; units: number; issues: number };

export function UploadSummary({ files, result }: { files: FileState[]; result: RebuildResult }) {
  const count = (status: FileState["status"]) => files.filter((f) => f.status === status).length;
  const cost = files.reduce((sum, f) => sum + (f.costUsd ?? 0), 0);
  const failed = count("failed");

  const parts = [`${count("done")} new`];
  if (count("duplicate") > 0) parts.push(`${count("duplicate")} already uploaded`);
  if (failed > 0) parts.push(`${failed} failed`);

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-green-200 bg-green-50 px-5 py-4">
      <div className="text-sm">
        <p className="font-semibold text-green-800">
          {parts.join(" · ")} · AI cost {formatUsd(cost)}
        </p>
        <p className="mt-1 text-ink/80">
          Portfolio updated: {plural(result.properties, "property", "properties")},{" "}
          {plural(result.units, "unit")}, {plural(result.issues, "open issue")}
        </p>
      </div>
      <div className="flex gap-2">
        {result.issues > 0 && (
          <Link
            href="/issues"
            className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:border-muted"
          >
            View issues
          </Link>
        )}
        <Link href="/" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
          View portfolio →
        </Link>
      </div>
    </section>
  );
}
