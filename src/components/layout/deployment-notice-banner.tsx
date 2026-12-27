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
    }, 30_000);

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
      <div className="relative z-40 border-b border-emerald-400/40 bg-gradient-to-r from-emerald-950/95 via-graphite-900/95 to-emerald-950/95 px-4 py-2 text-center text-xs font-semibold text-emerald-100 backdrop-blur-md">
        <span className="inline-flex flex-wrap items-center justify-center gap-2.5">
          <Rocket className="h-3.5 w-3.5 text-emerald-300" />
          <span>¡Nueva actualización de la web aplicada! Recarga para ver las mejoras.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-100 transition-colors hover:bg-emerald-500/35 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Actualizar ahora
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="relative z-40 border-b border-sky-400/40 bg-gradient-to-r from-sky-950/95 via-graphite-900/95 to-sky-950/95 px-4 py-2 text-center text-xs font-semibold text-sky-100 backdrop-blur-md">
      <span className="inline-flex flex-wrap items-center justify-center gap-2">
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-300" />
        <span>
          Estamos aplicando una actualización en la web... En unos segundos tendrás las novedades
          disponibles.
        </span>
      </span>
    </div>
  );
}
