"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Eye, MousePointerClick, Tv } from "lucide-react";
import type { LivePresenceStatsDto } from "@/app/api/v1/presence/heartbeat/route";

const VISITOR_STORAGE_KEY = "vc_gtd_visitor_id";

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = crypto.randomUUID();
    window.localStorage.setItem(VISITOR_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return `anon-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function LivePresenceBar() {
  const pathname = usePathname();
  const [stats, setStats] = React.useState<LivePresenceStatsDto | null>(null);
  const clicksRef = React.useRef(0);
  const lastPathRef = React.useRef<string | null>(null);

  // Track user clicks smoothly in memory (flushed on heartbeat every 40s)
  React.useEffect(() => {
    const onClick = () => {
      clicksRef.current = Math.min(200, clicksRef.current + 1);
    };
    window.addEventListener("click", onClick, { passive: true });
    return () => window.removeEventListener("click", onClick);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const visitorId = getOrCreateVisitorId();

    async function sendHeartbeat(isPageView: boolean) {
      if (document.visibilityState === "hidden" && !isPageView) return;
      const clicksDelta = clicksRef.current;
      clicksRef.current = 0;

      try {
        const res = await fetch("/api/v1/presence/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitorId,
            path: pathname || "/",
            isPageView,
            clicksDelta,
          }),
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: LivePresenceStatsDto };
        if (json.data && !cancelled) {
          setStats(json.data);
        }
      } catch {
        // Non-critical telemetry
      }
    }

    const isNewPage = lastPathRef.current !== pathname;
    lastPathRef.current = pathname;
    void sendHeartbeat(isNewPage);

    const timer = window.setInterval(() => {
      void sendHeartbeat(false);
    }, 40_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pathname]);

  if (!stats) return null;

  return (
    <div className="border-t border-white/8 bg-obsidian/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-[11px] text-slate-400 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            {stats.onlineTotal} {stats.onlineTotal === 1 ? "persona viendo" : "personas viendo"} ahora
          </span>

          <span
            title={
              stats.onlineTwitchUsers.length > 0
                ? `Conectados: ${stats.onlineTwitchUsers.join(", ")}`
                : "Usuarios logeados con Twitch ahora mismo"
            }
            className="inline-flex items-center gap-1.5 text-purple-300"
          >
            <Tv className="h-3 w-3" />
            <strong>{stats.onlineTwitchCount}</strong> con Twitch
            {stats.onlineTwitchUsers.length > 0 ? (
              <span className="hidden text-slate-400 md:inline">
                ({stats.onlineTwitchUsers.slice(0, 4).join(", ")}
                {stats.onlineTwitchCount > 4 ? ` +${stats.onlineTwitchCount - 4}` : ""})
              </span>
            ) : null}
          </span>
        </div>

        {stats.isAdmin && stats.totalPageViews !== null && stats.totalClicks !== null ? (
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="rounded bg-crimson-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-crimson-300 ring-1 ring-crimson-500/35">
              Solo Admin
            </span>
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Eye className="h-3 w-3 text-sky-400" />
              {stats.totalPageViews.toLocaleString("es-ES")} visitas
            </span>
            <span className="inline-flex items-center gap-1 text-slate-300">
              <MousePointerClick className="h-3 w-3 text-crimson-400" />
              {stats.totalClicks.toLocaleString("es-ES")} clics
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
