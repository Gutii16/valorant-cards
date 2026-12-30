"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Clock, ExternalLink, ShieldAlert, Tv, Wrench } from "lucide-react";
import { CookieConsentManager } from "@/components/legal/cookie-consent";
import { Button } from "@/components/ui/button";
import type { MaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { DeploymentNoticeBanner } from "./deployment-notice-banner";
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
  const router = useRouter();
  const isOverlay = pathname === "/overlay" || pathname.startsWith("/overlay/");
  const isExemptFromMaintenance =
    isOverlay ||
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  const [countdownSec, setCountdownSec] = React.useState<number | null>(() => {
    if (!maintenance?.closesAtIso) return null;
    const target = Date.parse(maintenance.closesAtIso);
    if (Number.isNaN(target)) return null;
    return Math.max(0, Math.ceil((target - Date.now()) / 1000));
  });

  React.useEffect(() => {
    if (!maintenance?.closesAtIso) {
      setCountdownSec(null);
      return;
    }
    const target = Date.parse(maintenance.closesAtIso);
    if (Number.isNaN(target)) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setCountdownSec(rem);
      if (rem === 0) {
        router.refresh();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [maintenance?.closesAtIso, router]);

  const formattedCountdown = React.useMemo(() => {
    if (countdownSec === null) return null;
    const h = Math.floor(countdownSec / 3600);
    const m = Math.floor((countdownSec % 3600) / 60);
    const s = countdownSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [countdownSec]);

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
    const isScheduledClose = maintenance.reason === "SCHEDULED_CLOSE";
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-6 py-16 text-center">
        <div className="mx-auto flex max-w-lg flex-col items-center gap-5 rounded-2xl border border-crimson-500/40 bg-graphite-900/90 p-8 shadow-[0_0_50px_rgba(255,46,76,0.18)]">
          <div
            className={`tactical-clip flex h-16 w-16 items-center justify-center border ${
              isStreamOffline
                ? "border-purple-400/50 bg-purple-500/15 text-purple-300"
                : isScheduledClose
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                  : "border-crimson-500/50 bg-crimson-500/15 text-crimson-300"
            }`}
          >
            {isStreamOffline ? (
              <Tv className="h-8 w-8" />
            ) : isScheduledClose ? (
              <Clock className="h-8 w-8" />
            ) : (
              <Wrench className="h-8 w-8" />
            )}
          </div>
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-crimson-400">
              GUTACREW CARDS | TACTICAL FAN COLLECTION · BETA
            </p>
            <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
              {isStreamOffline
                ? "Disponible Solo en Directo"
                : isScheduledClose
                  ? `Cierre de Sesión (${maintenance.closeAtTime})`
                  : "Mantenimiento en Curso"}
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
                href="https://gutacrew.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-4 w-4" />
                Ir a gutacrew.com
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
      {/* Subtle global GT logo watermark across all web tabs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
      >
        <Image
          src="/logo-transparent.png"
          alt=""
          width={720}
          height={720}
          priority={false}
          className="h-[460px] w-[460px] object-contain opacity-[0.06] sm:h-[640px] sm:w-[640px]"
        />
      </div>
      {maintenance?.enabled && isAdminUser ? (
        <div className="border-b border-crimson-500/50 bg-crimson-500/20 px-4 py-2 text-center text-xs font-semibold text-crimson-100">
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 text-crimson-300" />
            {maintenance.reason === "STREAM_OFFLINE"
              ? "CANAL OFFLINE — La web está cerrada automáticamente hasta que @gutaardo16_ esté en directo. Tú navegas como ADMIN."
              : maintenance.reason === "SCHEDULED_CLOSE"
                ? `CIERRE PROGRAMADO (${maintenance.closeAtTime}) — La web se ha cerrado automáticamente. Tú navegas como ADMIN.`
                : "MODO MANTENIMIENTO ACTIVO — Los visitantes ven la pantalla de mantenimiento. Tú navegas como ADMIN."}{" "}
            <Link href="/admin" className="underline hover:text-white">
              Reabrir en /admin
            </Link>
          </span>
        </div>
      ) : null}
      {header}
      <DeploymentNoticeBanner />
      {!maintenance?.enabled && formattedCountdown ? (
        <div className="sticky top-16 z-30 border-b border-amber-400/35 bg-gradient-to-r from-crimson-950/95 via-graphite-900/95 to-crimson-950/95 px-4 py-2 text-center text-xs font-semibold text-slate-100 backdrop-blur-md">
          <span className="inline-flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-crimson-400/50 bg-crimson-500/20 px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-widest text-crimson-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson-400" />
              CIERRA HOY
            </span>
            <span className="text-slate-200">
              ¡Aprovecha para abrir tus packs y completar tu álbum antes de las{" "}
              <strong className="text-white">{maintenance?.closeAtTime}</strong>!
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-black tracking-wider text-amber-300">
              <Clock className="h-3 w-3 text-amber-300" />
              {formattedCountdown}
            </span>
          </span>
        </div>
      ) : null}
      <main className="relative z-10 flex-1">{children}</main>
      <LivePresenceBar />
      {footer}
      <CookieConsentManager />
    </>
  );
}
