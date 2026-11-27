import { DocumentLink } from "@/components/DocumentLink";
import { FileIcon } from "@/components/icons";
import type { PortfolioIssue } from "@/lib/queries";
import { IssueKindBadge } from "./IssueKindBadge";

// What the user can do about each kind of issue
const nextStep: Record<PortfolioIssue["kind"], string> = {
  CONFLICT: "Check the source document. If it is wrong, delete it under Documents and upload a corrected version.",
  MISSING: "Upload a document that contains the missing value, or replace the incomplete one under Documents.",
  UNMATCHED: "Upload the related lease, or ignore this document if it does not belong to the portfolio.",
  OVERLAP: "Upload the termination of the earlier lease.",
  FAILED: "Check that the file is a readable PDF and upload it again.",
};

export function IssueCard({ issue }: { issue: PortfolioIssue }) {
  return (
    <li className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <IssueKindBadge kind={issue.kind} />
        {issue.context && <span className="text-sm text-muted">{issue.context}</span>}
      </div>

      <h2 className="mt-3 text-lg font-semibold">{issue.title}</h2>
      {issue.message !== issue.title && (
        <p className="mt-3 rounded-lg bg-canvas px-4 py-3 text-sm text-ink/80">{issue.message}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span>Source:</span>
        {issue.documents.map((d) => (
          <DocumentLink
            key={d.id}
            id={d.id}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-ink hover:border-brand hover:text-brand"
          >
            <FileIcon className="h-3.5 w-3.5" />
            {d.filename}
          </DocumentLink>
        ))}
      </div>

      <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
        <span className="font-semibold text-ink">Next step: </span>
        {nextStep[issue.kind]}
      </p>
    </li>
  );
}
