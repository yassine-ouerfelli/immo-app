import type { DocumentItem } from "@/lib/queries";

type Status = DocumentItem["status"];

const styles: Record<Status, string> = {
  DONE: "bg-green-100 text-green-800",
  FAILED: "bg-red-100 text-red-700",
  PROCESSING: "bg-brand-soft text-brand",
  PENDING: "bg-slate-100 text-slate-700",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`rounded-md px-2 py-1 text-xs font-semibold ${styles[status]}`}>{status}</span>;
}
