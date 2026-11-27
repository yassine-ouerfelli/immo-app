"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Reloads the server data every 2 s while documents are still being read
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [active, router]);

  return null;
}
