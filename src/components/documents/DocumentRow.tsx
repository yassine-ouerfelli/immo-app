import { DocumentLink } from "@/components/DocumentLink";
import { FileIcon } from "@/components/icons";
import { formatDateTime, formatDocType, formatUsd } from "@/lib/format";
import type { DocumentItem } from "@/lib/queries";
import { DeleteDocumentButton } from "./DeleteDocumentButton";
import { StatusBadge } from "./StatusBadge";

export function DocumentRow({ document: d }: { document: DocumentItem }) {
  return (
    <tr className="border-t border-line align-top">
      <td className="px-5 py-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <FileIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <DocumentLink id={d.id} className="font-medium hover:text-brand hover:underline">
              {d.filename}
            </DocumentLink>
            {d.error && <p className="mt-1 text-xs text-red-600">{d.error}</p>}
          </div>
        </div>
      </td>
      <td className="px-5 py-3 text-muted">{d.docType ? formatDocType(d.docType) : "–"}</td>
      <td className="px-5 py-3">
        <StatusBadge status={d.status} />
      </td>
      <td className="px-5 py-3 text-muted">{formatDateTime(d.createdAt)}</td>
      <td className="px-5 py-3 text-right tabular-nums">{d.costUsd === null ? "–" : formatUsd(d.costUsd)}</td>
      <td className="px-3 py-2 text-right">
        <DeleteDocumentButton id={d.id} filename={d.filename} />
      </td>
    </tr>
  );
}
