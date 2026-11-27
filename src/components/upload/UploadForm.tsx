"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DropZone } from "./DropZone";
import type { FileState } from "./FileRow";
import { UploadProgress } from "./UploadProgress";
import { UploadSummary, type RebuildResult } from "./UploadSummary";

export function UploadForm({ allowTestMode }: { allowTestMode: boolean }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<File[]>([]);
  const [files, setFiles] = useState<FileState[]>([]);
  const [testMode, setTestMode] = useState(false);
  const [phase, setPhase] = useState<"idle" | "uploading" | "rebuilding" | "done">("idle");
  const [result, setResult] = useState<RebuildResult | null>(null);
  const [rebuildError, setRebuildError] = useState<string | null>(null);
  const busy = phase === "uploading" || phase === "rebuilding";

  function choose(picked: File[]) {
    setChosen(picked);
    setFiles([]);
    setResult(null);
    setPhase("idle");
  }

  // Change one file's row, keep the others
  function update(index: number, patch: Partial<FileState>) {
    setFiles((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (chosen.length === 0) return;

    setPhase("uploading");
    setResult(null);
    setRebuildError(null);
    setFiles(chosen.map((f) => ({ name: f.name, status: "waiting" })));

    // One file after the other, so each row can update on its own
    for (const [i, file] of chosen.entries()) {
      update(i, { status: "reading" });

      const form = new FormData();
      form.append("file", file);
      form.append("fixtures", String(testMode));

      try {
        const res = await fetch("/api/upload", { method: "POST", body: form });
        const data = await res.json();

        if (!res.ok || data.status === "FAILED") {
          update(i, { status: "failed", detail: data.error ?? "Failed" });
        } else if (data.duplicate) {
          update(i, { status: "duplicate" });
        } else {
          update(i, {
            status: "done",
            detail: `${data.docType ?? "document"} · $${data.costUsd.toFixed(3)}`,
            costUsd: data.costUsd,
          });
        }
      } catch {
        update(i, { status: "failed", detail: "Server or network error" });
      }
    }

    // Rebuild once, after all files
    setPhase("rebuilding");
    try {
      const res = await fetch("/api/rebuild", { method: "POST" });
      if (!res.ok) throw new Error(`Rebuild failed (${res.status})`);
      setResult(await res.json());
    } catch {
      setRebuildError("The files were saved, but the portfolio could not be rebuilt. Please try uploading again.");
    } finally {
      setPhase("done");
      setChosen([]);
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <DropZone disabled={busy} onFiles={choose} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">
          {chosen.length === 0
            ? "No files selected."
            : `${chosen.length} ${chosen.length === 1 ? "file" : "files"} selected: ${chosen.map((f) => f.name).join(", ")}`}
        </p>
        <div className="flex items-center gap-4">
          {allowTestMode && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={testMode}
                disabled={busy}
                onChange={(e) => setTestMode(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              Test mode (no AI cost only for dev)
            </label>
          )}
          <button
            type="submit"
            disabled={busy || chosen.length === 0}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      </div>

      {busy && (
        <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">
          Keep this tab open until the upload has finished.
        </p>
      )}

      {files.length > 0 && phase !== "idle" && <UploadProgress files={files} phase={phase} />}
      {phase === "done" && result && <UploadSummary files={files} result={result} />}
      {phase === "done" && rebuildError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {rebuildError}
        </p>
      )}
    </form>
  );
}
