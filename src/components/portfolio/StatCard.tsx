import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: "default" | "danger";
  href?: string;
};

export function StatCard({ label, value, hint, icon, tone = "default", href }: Props) {
  const danger = tone === "danger";
  const content = (
    <>
      <div className="flex items-center justify-between">
        <span className={`text-sm ${danger ? "text-red-700" : "text-muted"}`}>{label}</span>
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-lg ${
            danger ? "bg-red-100 text-red-600" : "bg-brand-soft text-brand"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className={`mt-3 text-3xl font-semibold tracking-tight ${danger ? "text-red-700" : ""}`}>{value}</p>
      {hint && <p className={`mt-1 text-xs ${danger ? "text-red-600" : "text-muted"}`}>{hint}</p>}
    </>
  );

  const box = `rounded-xl border p-5 shadow-sm ${danger ? "border-red-200 bg-red-50" : "border-line bg-white"}`;
  // With href the whole card is a link
  return href ? (
    <Link href={href} className={`${box} transition-shadow hover:shadow-md`}>
      {content}
    </Link>
  ) : (
    <div className={box}>{content}</div>
  );
}
