import { connection } from "next/server";
import { getIssues } from "@/lib/queries";
import { IssueCard } from "./IssueCard";
import { IssueFilter } from "./IssueFilter";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function IssueList({ searchParams }: Props) {
  await connection();
  const [issues, params] = await Promise.all([getIssues(), searchParams]);

  // ?kind=CONFLICT → only conflicts; no parameter → all
  const kind = typeof params.kind === "string" ? params.kind : null;
  const shown = kind ? issues.filter((i) => i.kind === kind) : issues;

  if (issues.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-line bg-white p-10 text-center shadow-sm">
        <p className="font-semibold">No open issues</p>
        <p className="mt-1 text-sm text-muted">Every document could be placed without guessing.</p>
      </div>
    );
  }

  return (
    <>
      <IssueFilter issues={issues} active={kind} />
      {shown.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">
          No issues of this kind.
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {shown.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </ul>
      )}
    </>
  );
}
