"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Refresh server-rendered labels once at the next actual transition. No periodic reads.
export default function ScoreFreshnessRefresh({ delay }: { delay: number | null }) {
  const router = useRouter();
  useEffect(() => {
    if (delay === null) return;
    const due = performance.now() + delay;
    let refreshed = false;
    const refresh = () => {
      if (!refreshed && performance.now() >= due && !document.hidden && navigator.onLine) {
        refreshed = true;
        router.refresh();
      }
    };
    const timer = setTimeout(refresh, delay + 1);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [delay, router]);
  return null;
}
