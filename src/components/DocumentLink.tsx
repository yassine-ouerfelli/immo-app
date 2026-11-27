import type { ReactNode } from "react";

type Props = { id: number; className?: string; children: ReactNode };

// Opens the original PDF in a new tab (served by /api/documents/[id])
export function DocumentLink({ id, className, children }: Props) {
  return (
    <a href={`/api/documents/${id}`} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
