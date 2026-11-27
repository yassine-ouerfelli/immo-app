"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Props = { href: string; icon: ReactNode; badge?: ReactNode; children: ReactNode };

export function NavLink({ href, icon, badge, children }: Props) {
  const pathname = usePathname();
  // "/" must match exactly, otherwise it would be active on every page
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
        active
          ? "bg-gradient-to-r from-brand to-brand-dark text-white shadow-sm shadow-brand/30"
          : "text-muted hover:bg-canvas hover:text-ink"
      }`}
    >
      {icon}
      <span className="flex-1">{children}</span>
      {badge}
    </Link>
  );
}
