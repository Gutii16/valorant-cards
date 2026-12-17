"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps /album, /packs, and /inventory automatically synced with cards opened
 * via the Twitch chat bot (!pack) when the user switches back to the browser tab
 * or stays on the page during a live stream.
 */
export function LiveSyncOnFocus({ intervalMs = 25_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const lastRefreshRef = React.useRef<number>(0);

  React.useEffect(() => {
    const triggerRefresh = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshRef.current < 8_000) return;
      lastRefreshRef.current = now;
      router.refresh();
    };

    const onVisibility = () => triggerRefresh();
    const onFocus = () => triggerRefresh();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(triggerRefresh, intervalMs);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [router, intervalMs]);

  return null;
}
