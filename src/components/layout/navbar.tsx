"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  Clock,
  Coins,
  Layers,
  LogOut,
  Mail,
  Menu,
  PackageOpen,
  Shield,
  ShieldAlert,
  Trophy,
  Tv,
  X,
} from "lucide-react";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";

export interface NavbarUser {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
  walletBalance: number;
  isAdmin: boolean;
  nextFreePackAt: string | null;
  pendingIncomingTrades?: number;
}

function formatShortTimer(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const NAV_ITEMS = [
  { href: "/packs", label: "Packs", icon: PackageOpen },
  { href: "/album", label: "Álbum", icon: BookOpen },
  { href: "/inventory", label: "Inventario", icon: Shield },
  { href: "/collection", label: "Colecciones", icon: Layers },
  { href: "/trades", label: "Intercambios", icon: ArrowLeftRight },
  { href: "/leaderboard", label: "Ranking", icon: Trophy },
] as const;

const MOBILE_EXTRA_ITEMS = [
  { href: "/events", label: "Eventos", icon: CalendarClock },
  { href: "/contact", label: "Contacto", icon: Mail },
] as const;

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const mobileOpen = openPath === pathname;

  const nextFreePackAt = user?.nextFreePackAt ?? null;
  React.useEffect(() => {
    if (!nextFreePackAt) return;
    const targetMs = Date.parse(nextFreePackAt);
    if (Number.isNaN(targetMs) || targetMs <= Date.now()) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= targetMs) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [nextFreePackAt]);

  const freePackRemainingSec = React.useMemo(() => {
    if (!nextFreePackAt) return 0;
    const targetMs = Date.parse(nextFreePackAt);
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  }, [nextFreePackAt, nowMs]);

  const toggleMobile = () => {
    setOpenPath((prev) => (prev === pathname ? null : pathname));
  };

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-obsidian/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center transition-transform group-hover:scale-110">
            <Image
              src="/logo-transparent.png"
              alt="GutaCrew Cards"
              width={40}
              height={40}
              priority
              className="h-full w-full object-contain drop-shadow-[0_0_10px_rgba(255,46,76,0.4)]"
            />
          </div>
          <div className="flex flex-col leading-none lg:hidden xl:flex">
            <span className="whitespace-nowrap font-display text-xs font-bold uppercase tracking-[0.14em] text-white">
              GUTACREW CARDS
            </span>
            <span className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.18em] text-crimson-400">
              TACTICAL FAN COLLECTION
            </span>
          </div>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isPacks = item.href === "/packs";
            const isTrades = item.href === "/trades";
            const pendingTrades = user?.pendingIncomingTrades ?? 0;
            const freePackReady = isPacks && Boolean(user) && freePackRemainingSec === 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={
                  isPacks && user
                    ? freePackReady
                      ? "¡Tienes tu pack gratis listo para abrir!"
                      : `Próximo pack gratis en ${formatShortTimer(freePackRemainingSec)}`
                    : isTrades && pendingTrades > 0
                      ? `Tienes ${pendingTrades} ${pendingTrades === 1 ? "oferta pendiente" : "ofertas pendientes"}`
                      : undefined
                }
                className={cn(
                  "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] transition-all",
                  active
                    ? "bg-crimson-500/20 text-crimson-200 ring-1 ring-crimson-500/45 shadow-[0_0_16px_rgba(255,46,76,0.2)]"
                    : freePackReady
                      ? "bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15"
                      : "text-slate-300 hover:bg-white/6 hover:text-white",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
                {isTrades && pendingTrades > 0 ? (
                  <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson-500 px-1 font-mono text-[10px] font-black leading-none text-white shadow-[0_0_10px_rgba(255,46,76,0.75)]">
                    {pendingTrades}
                  </span>
                ) : null}
                {isPacks && user ? (
                  <span
                    className={cn(
                      "ml-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none",
                      freePackReady
                        ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/55"
                        : "bg-white/10 text-slate-300",
                    )}
                  >
                    {freePackReady ? (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    ) : (
                      <Clock className="h-2.5 w-2.5 shrink-0" />
                    )}
                    {freePackReady ? "Listo" : formatShortTimer(freePackRemainingSec)}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <div className="hidden shrink-0 items-center gap-2 sm:flex">
              <div
                title="Saldo de GutoCredits"
                className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-crimson-500/35 bg-crimson-500/10 px-2.5 font-mono text-xs font-bold text-crimson-200"
              >
                <Coins className="h-3.5 w-3.5 shrink-0 text-crimson-400" />
                {user.walletBalance.toLocaleString("es-ES")}
              </div>

              <Button
                asChild
                size="sm"
                variant={pathname === "/profile" ? "primary" : "secondary"}
                className="h-8 shrink-0 rounded-lg border border-white/15 px-2.5 text-xs"
              >
                <Link href="/profile" title={`Mi Perfil (${user.displayName})`}>
                  <TwitchAvatar
                    avatarUrl={user.avatarUrl}
                    displayName={user.displayName}
                    size="xs"
                    className="rounded-md"
                  />
                  <span>Mi Perfil</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    N{user.level}
                  </span>
                </Link>
              </Button>

              {user.isAdmin ? (
                <Button
                  asChild
                  size="sm"
                  variant={pathname === "/admin" ? "primary" : "secondary"}
                  className="h-8 shrink-0 rounded-lg px-2.5 text-xs"
                >
                  <Link href="/admin" title="Panel de Administración">
                    <ShieldAlert className="h-3.5 w-3.5 text-crimson-400" />
                    <span className="hidden xl:inline">Admin</span>
                  </Link>
                </Button>
              ) : null}

              <span aria-hidden="true" className="h-5 w-px bg-white/10" />

              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                disabled={loggingOut}
                onClick={handleLogout}
                className="h-8 w-8 shrink-0 rounded-lg border border-white/10 text-slate-400 hover:border-crimson-500/50 hover:bg-crimson-500/15 hover:text-crimson-200"
              >
                <LogOut className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <Button asChild size="sm" variant="primary" className="hidden sm:inline-flex">
              <a href="/api/v1/auth/twitch?next=%2Falbum">
                <Tv className="h-3.5 w-3.5" />
                Entrar con Twitch
              </a>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={mobileOpen}
            onClick={toggleMobile}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-white/10 bg-graphite-950/95 lg:hidden"
          >
            <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4">
              {[...NAV_ITEMS, ...MOBILE_EXTRA_ITEMS].map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold uppercase tracking-[0.1em]",
                      active
                        ? "bg-crimson-500/15 text-crimson-300"
                        : "text-slate-300 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                    {item.href === "/trades" && (user?.pendingIncomingTrades ?? 0) > 0 ? (
                      <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-crimson-500 px-1.5 font-mono text-[10px] font-black text-white">
                        {user?.pendingIncomingTrades}
                      </span>
                    ) : null}
                  </Link>
                );
              })}

              <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
                {user ? (
                  <>
                    <div className="flex items-center justify-between rounded-md border border-white/10 bg-obsidian/70 px-3 py-2 text-xs">
                      <span className="flex items-center gap-2 font-semibold text-white">
                        <TwitchAvatar
                          avatarUrl={user.avatarUrl}
                          displayName={user.displayName}
                          size="xs"
                          className="rounded-md"
                        />
                        {user.displayName} (Nivel {user.level})
                      </span>
                      <span className="font-mono font-bold text-crimson-300">
                        {user.walletBalance.toLocaleString("es-ES")} GC
                      </span>
                    </div>
                    <Button asChild variant="secondary" className="w-full">
                      <Link href="/profile">Mi Perfil y Sesiones</Link>
                    </Button>
                    {user.isAdmin ? (
                      <Button asChild variant="secondary" className="w-full">
                        <Link href="/admin">Panel Admin</Link>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="destructive"
                      className="w-full"
                      disabled={loggingOut}
                      onClick={handleLogout}
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar sesión
                    </Button>
                  </>
                ) : (
                  <Button asChild className="w-full">
                    <a href="/api/v1/auth/twitch?next=%2Falbum">
                      <Tv className="h-4 w-4" />
                      Entrar con Twitch
                    </a>
                  </Button>
                )}
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
