import { DocumentLink } from "@/components/DocumentLink";
import { FileIcon } from "@/components/icons";

type Props = { label: string; documents: { id: number; filename: string }[] };

// A row of clickable PDF names: where the values above come from
export function SourceDocuments({ label, documents }: Props) {
  if (documents.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <span>{label}:</span>
      {documents.map((d) => (
        <DocumentLink
          key={d.id}
          id={d.id}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-0.5 text-ink hover:border-brand hover:text-brand"
        >
          <FileIcon className="h-3 w-3" />
          {d.filename}
        </DocumentLink>
      ))}
    </div>
  );
}
