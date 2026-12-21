"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, ShieldAlert, Tv, Wrench } from "lucide-react";
import { CookieConsentManager } from "@/components/legal/cookie-consent";
import { Button } from "@/components/ui/button";
import type { MaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { LivePresenceBar } from "./presence-bar";

export function LayoutShell({
  header,
  footer,
  maintenance,
  isAdminUser = false,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  maintenance?: MaintenanceModeConfig;
  isAdminUser?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isOverlay = pathname === "/overlay" || pathname.startsWith("/overlay/");
  const isExemptFromMaintenance =
    isOverlay ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  React.useEffect(() => {
    if (!isOverlay) return;
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    const prevBodyImg = document.body.style.backgroundImage;
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.backgroundImage = "none";

    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
      document.body.style.backgroundImage = prevBodyImg;
    };
  }, [isOverlay]);

  if (isOverlay) {
    return <main className="min-h-screen w-full bg-transparent">{children}</main>;
  }

  if (maintenance?.enabled && !isAdminUser && !isExemptFromMaintenance) {
    const isStreamOffline = maintenance.reason === "STREAM_OFFLINE";
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-6 py-16 text-center">
        <div className="mx-auto flex max-w-lg flex-col items-center gap-5 rounded-2xl border border-crimson-500/40 bg-graphite-900/90 p-8 shadow-[0_0_50px_rgba(255,46,76,0.18)]">
          <div
            className={`tactical-clip flex h-16 w-16 items-center justify-center border ${
              isStreamOffline
                ? "border-purple-400/50 bg-purple-500/15 text-purple-300"
                : "border-crimson-500/50 bg-crimson-500/15 text-crimson-300"
            }`}
          >
            {isStreamOffline ? <Tv className="h-8 w-8" /> : <Wrench className="h-8 w-8" />}
          </div>
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-crimson-400">
              VALORANT COLLECTION | GUTACREW · BETA
            </p>
            <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
              {isStreamOffline ? "Disponible Solo en Directo" : "Mantenimiento en Curso"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {maintenance.message}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild size="md">
              <a
                href="https://www.twitch.tv/gutaardo16_"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Tv className="h-4 w-4" />
                Ir al canal de @gutaardo16_
              </a>
            </Button>
            <Button asChild size="md" variant="secondary">
              <a
                href="https://linktr.ee/gutaardo16_"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-4 w-4" />
                Redes sociales
              </a>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      {maintenance?.enabled && isAdminUser ? (
        <div className="border-b border-crimson-500/50 bg-crimson-500/20 px-4 py-2 text-center text-xs font-semibold text-crimson-100">
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 text-crimson-300" />
            {maintenance.reason === "STREAM_OFFLINE"
              ? "CANAL OFFLINE — La web está en mantenimiento automático hasta que @gutaardo16_ esté en directo. Tú navegas como ADMIN."
              : "MODO MANTENIMIENTO ACTIVO — Los visitantes ven la pantalla de mantenimiento. Tú navegas como ADMIN."}{" "}
            <Link href="/admin" className="underline hover:text-white">
              Configurar en /admin
            </Link>
          </span>
        </div>
      ) : null}
      {header}
      <main className="flex-1">{children}</main>
      <LivePresenceBar />
      {footer}
      <CookieConsentManager />
    </>
  );
}
