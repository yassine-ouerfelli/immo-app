import type { ReactNode } from "react";
import { CheckIcon, CopyIcon, SpinnerIcon, XIcon } from "@/components/icons";

export type FileStatus = "waiting" | "reading" | "done" | "duplicate" | "failed";
export type FileState = { name: string; status: FileStatus; detail?: string; costUsd?: number };

const look: Record<FileStatus, { icon: ReactNode; circle: string; text: string; label: string }> = {
  waiting: { icon: null, circle: "border-2 border-line", text: "text-muted", label: "Waiting" },
  reading: { icon: <SpinnerIcon className="h-4 w-4" />, circle: "bg-brand-soft text-brand", text: "text-brand", label: "Reading…" },
  done: { icon: <CheckIcon className="h-4 w-4" />, circle: "bg-green-100 text-green-700", text: "text-green-700", label: "Done" },
  duplicate: { icon: <CopyIcon className="h-4 w-4" />, circle: "bg-slate-100 text-slate-600", text: "text-muted", label: "Already uploaded · skipped" },
  failed: { icon: <XIcon className="h-4 w-4" />, circle: "bg-red-100 text-red-600", text: "text-red-600", label: "Failed" },
};

export function FileRow({ file }: { file: FileState }) {
  const l = look[file.status];
  return (
    <li className="flex items-center gap-3 border-t border-line px-5 py-3 text-sm">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${l.circle}`}
        role="img"
        aria-label={l.label}
      >
        {l.icon}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
      <span className={`shrink-0 text-right text-xs sm:text-sm ${l.text}`}>{file.detail ?? l.label}</span>
    </li>
  );
}
