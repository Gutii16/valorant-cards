"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Syncs /album, /packs, and /inventory when the user switches back to the tab
 * (e.g. after typing !pack in Twitch chat), without aggressive background
 * polling that would waste PostgreSQL/Supabase egress bandwidth.
 */
export function LiveSyncOnFocus({ cooldownMs = 30_000 }: { cooldownMs?: number }) {
  const router = useRouter();
  const lastRefreshRef = React.useRef<number>(Date.now());

  React.useEffect(() => {
    const triggerRefresh = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshRef.current < cooldownMs) return;
      lastRefreshRef.current = now;
      router.refresh();
    };

    document.addEventListener("visibilitychange", triggerRefresh);
    window.addEventListener("focus", triggerRefresh);

    return () => {
      document.removeEventListener("visibilitychange", triggerRefresh);
      window.removeEventListener("focus", triggerRefresh);
    };
  }, [router, cooldownMs]);

  return null;
}
