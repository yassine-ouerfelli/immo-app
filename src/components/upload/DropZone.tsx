import { useId, useState } from "react";
import { UploadIcon } from "@/components/icons";

type Props = { disabled: boolean; onFiles: (files: File[]) => void };

// Drag PDFs onto the box, or click the button to open the file dialog
export function DropZone({ disabled, onFiles }: Props) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault(); // without this the browser would open the PDF instead of dropping it
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) onFiles(Array.from(e.dataTransfer.files));
      }}
      className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
        dragging ? "border-brand bg-brand-soft" : "border-brand/30 bg-white"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
        <UploadIcon />
      </span>
      <p className="font-semibold">{dragging ? "Drop to add the files" : "Drop PDFs here"}</p>
      <p className="text-sm text-muted">or</p>

      {/* The real file input is hidden; the label is the visible button and opens it */}
      <label
        htmlFor={inputId}
        className={`rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold shadow-sm ${
          disabled ? "cursor-not-allowed" : "cursor-pointer hover:border-brand hover:text-brand"
        }`}
      >
        Choose files
      </label>
      <input
        id={inputId}
        type="file"
        accept="application/pdf"
        multiple
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = ""; // so choosing the same file again still triggers onChange
        }}
      />
      <p className="text-xs text-muted">Leases, rent increases, terminations, tax notices · PDF only</p>
    </div>
  );
}
