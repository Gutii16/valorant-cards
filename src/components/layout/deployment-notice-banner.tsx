"use client";

import * as React from "react";
import { RefreshCw, Rocket } from "lucide-react";

const CLIENT_BUILD_ID = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? null;

export function DeploymentNoticeBanner() {
  const [isDeploying, setIsDeploying] = React.useState(false);
  const [updateReady, setUpdateReady] = React.useState(false);
  const [latestSha, setLatestSha] = React.useState<string | null>(null);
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
            setLatestSha(serverBuildId.slice(0, 7));
            setUpdateReady(true);
            if (!document.title.startsWith("[NUEVA VERSIÓN]")) {
              document.title = `[NUEVA VERSIÓN] ${document.title}`;
            }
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
      <>
        <div className="relative z-40 border-b border-emerald-400/45 bg-gradient-to-r from-emerald-950/95 via-graphite-900/95 to-emerald-950/95 px-4 py-2 text-center text-xs font-semibold text-emerald-100 backdrop-blur-md">
          <span className="inline-flex flex-wrap items-center justify-center gap-2.5">
            <Rocket className="h-3.5 w-3.5 text-emerald-300" />
            <span>
              ¡Vercel terminó el despliegue{latestSha ? ` (${latestSha})` : ""}! Recarga para ver la
              nueva versión.
            </span>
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

        {/* Floating bottom-right toast so it's visible even when scrolled down */}
        <div className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-emerald-400/60 bg-obsidian/95 px-4 py-3 text-xs text-emerald-100 shadow-[0_10px_35px_rgba(16,185,129,0.3)] backdrop-blur-md">
          <Rocket className="h-4 w-4 shrink-0 animate-bounce text-emerald-300" />
          <div className="flex flex-col">
            <span className="font-display font-bold uppercase tracking-wider text-emerald-200">
              Nueva versión lista {latestSha ? `(${latestSha})` : ""}
            </span>
            <span className="text-[11px] text-slate-300">Vercel completó el despliegue.</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 font-mono text-[11px] font-black text-obsidian transition-colors hover:bg-emerald-400 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Recargar
          </button>
        </div>
      </>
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

