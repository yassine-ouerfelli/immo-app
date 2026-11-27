import { FileRow, type FileState } from "./FileRow";

type Props = { files: FileState[]; phase: "uploading" | "rebuilding" | "done" };

export function UploadProgress({ files, phase }: Props) {
  const finished = files.filter((f) => f.status !== "waiting" && f.status !== "reading").length;
  const percent = phase === "uploading" ? Math.round((finished / files.length) * 100) : 100;

  const label =
    phase === "rebuilding"
      ? "Rebuilding portfolio…"
      : phase === "done"
        ? `${files.length} of ${files.length} processed`
        : `Processing ${Math.min(finished + 1, files.length)} of ${files.length}…`;

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
      <div className="px-5 py-4">
        <div className="flex justify-between text-sm">
          <span className="font-semibold">{label}</span>
          <span className="text-muted">{percent}%</span>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-canvas"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ul>
        {files.map((f, i) => (
          <FileRow key={`${i}-${f.name}`} file={f} />
        ))}
      </ul>
    </section>
  );
}
