import Link from "next/link";
import { connection } from "next/server";
import { DocumentLink } from "@/components/DocumentLink";
import { FileIcon } from "@/components/icons";
import { formatDateTime, formatDocType } from "@/lib/format";
import { getDocuments } from "@/lib/queries";

export async function RecentActivity() {
  await connection();
  const recent = (await getDocuments()).slice(0, 6);

  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Recent activity</h2>

      {recent.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No documents yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {recent.map((d) => {
            const failed = d.status === "FAILED";
            return (
              <li key={d.id} className="flex items-start gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    failed ? "bg-red-100 text-red-600" : "bg-brand-soft text-brand"
                  }`}
                >
                  <FileIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted">{failed ? "Could not be read" : formatDocType(d.docType)}</p>
                  <DocumentLink id={d.id} className="block truncate text-sm font-medium hover:text-brand">
                    {d.filename}
                  </DocumentLink>
                  <p className="text-xs text-muted">{formatDateTime(d.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/documents" className="mt-5 inline-block text-sm font-medium text-brand hover:text-brand-dark">
        View all documents →
      </Link>
    </section>
  );
}
