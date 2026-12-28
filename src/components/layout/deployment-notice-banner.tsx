"use client";

import * as React from "react";
import { RefreshCw, Rocket } from "lucide-react";

const CLIENT_BUILD_ID = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? null;

export function DeploymentNoticeBanner() {
  const [isDeploying, setIsDeploying] = React.useState(false);
  const [updateReady, setUpdateReady] = React.useState(false);
  const initialBuildIdRef = React.useRef<string | null>(CLIENT_BUILD_ID);

  React.useEffect(() => {
    let cancelled = false;

    async function checkStatus() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/v1/system/deployment-status", {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          data?: { buildId?: string; isDeploying?: boolean };
        };
        if (!json.data || cancelled) return;

        setIsDeploying(Boolean(json.data.isDeploying));

        const serverBuildId = json.data.buildId;
        if (serverBuildId && serverBuildId !== "local") {
          if (!initialBuildIdRef.current) {
            initialBuildIdRef.current = serverBuildId;
          } else if (initialBuildIdRef.current !== serverBuildId) {
            setUpdateReady(true);
          }
        }
      } catch {
        // Ignore transient network errors during deployment cutover
      }
    }

    void checkStatus();
    const interval = window.setInterval(() => {
      void checkStatus();
    }, 10_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void checkStatus();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!isDeploying && !updateReady) return null;

  if (updateReady) {
    return (
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="fixed right-4 bottom-4 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-400/60 bg-obsidian/95 px-4 py-3 text-left text-xs text-emerald-100 shadow-[0_10px_35px_rgba(16,185,129,0.28)] backdrop-blur-md transition-transform hover:scale-[1.02] hover:border-emerald-300 cursor-pointer"
      >
        <Rocket className="h-4 w-4 shrink-0 text-emerald-300" />
        <div className="flex flex-col">
          <span className="font-display font-bold uppercase tracking-wider text-emerald-200">
            Nueva versión disponible
          </span>
          <span className="text-[11px] text-slate-300">Haz clic para actualizar</span>
        </div>
        <RefreshCw className="ml-1 h-3.5 w-3.5 shrink-0 text-emerald-300" />
      </button>
    );
  }

  return (
    <div className="relative z-40 border-b border-sky-400/40 bg-gradient-to-r from-sky-950/95 via-graphite-900/95 to-sky-950/95 px-4 py-2 text-center text-xs font-semibold text-sky-100 backdrop-blur-md">
      <span className="inline-flex flex-wrap items-center justify-center gap-2">
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-300" />
        <span>Estamos aplicando mejoras en la web... En unos segundos estará lista.</span>
      </span>
    </div>
  );
}

