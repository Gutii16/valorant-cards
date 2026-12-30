"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  Coffee,
  Coins,
  Crown,
  Gem,
  Gift,
  Layers,
  PackageOpen,
  Shield,
  Sparkles,
  Tag,
  Ticket,
  Tv,
} from "lucide-react";
import { ErrorBanner } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { playCaughtYouWarningSound } from "@/lib/audio/legendary-sound";
import { cn } from "@/lib/utils";
import type { WalletSnapshot } from "@/modules/economy/domain/types";
import {
  computePackBundlePricing,
  PACK_BUNDLE_TIERS,
  type PackBundleQuantity,
  type PackCatalogDto,
  type PityStatusDto,
} from "@/modules/packs/domain/pack-engine";
import { computePackVoucherSellValue } from "@/modules/packs/domain/types";
import type {
  FreePackCooldownDto,
  PackOpeningResultDto,
  PackVoucherDto,
  WatchTimeGateDto,
} from "@/modules/packs/infrastructure/packs.repository";

const PackOpeningStage = dynamic(
  () => import("./pack-opening-stage").then((mod) => mod.PackOpeningStage),
  { ssr: false },
);

const PACK_ACCENTS: Record<string, string> = {
  BASIC_PACK: "border-slate-500/35",
  PREMIUM_PACK: "border-sky-500/45",
  SPECIAL_PACK: "border-purple-500/50",
  LEGENDARY_PACK: "border-crimson-500/75 shadow-[0_0_28px_rgba(255,46,76,0.18)]",
  RADIANT_PACK: "border-amber-300/85 shadow-[0_0_38px_rgba(251,191,36,0.28)]",
  EVENT_PACK: "border-emerald-400/70 shadow-[0_0_28px_rgba(52,211,153,0.22)]",
};

const PACK_TIER_LABELS: Record<string, string> = {
  BASIC_PACK: "Calidad Normal",
  PREMIUM_PACK: "Calidad Ampliada",
  SPECIAL_PACK: "Calidad Superior",
  LEGENDARY_PACK: "Calidad Legendaria",
  RADIANT_PACK: "Calidad Suprema",
  EVENT_PACK: "Edición GutaCrew",
};

const PACK_ARTWORK_FALLBACK: Record<string, string> = {
  BASIC_PACK: "/packs/basic-pack.jpg",
  PREMIUM_PACK: "/packs/premium-pack.jpg",
  SPECIAL_PACK: "/packs/special-pack.jpg",
  LEGENDARY_PACK: "/packs/legendary-pack.jpg",
  RADIANT_PACK: "/packs/radiant-pack.jpg",
  EVENT_PACK: "/packs/event-pack.jpg",
};

function resolvePackArtwork(pack: Pick<PackCatalogDto, "code" | "packType" | "imageUrl">): string | null {
  const mapped = PACK_ARTWORK_FALLBACK[pack.code] ?? PACK_ARTWORK_FALLBACK[pack.packType];
  if (mapped) {
    return mapped;
  }
  if (pack.imageUrl && pack.imageUrl.trim().length > 0 && !pack.imageUrl.includes("/placeholders/")) {
    return pack.imageUrl;
  }
  return null;
}

function computeTargetOpeningProgress(elapsedMs: number): number {
  const elapsedSec = Math.max(0, elapsedMs / 1000);
  // 0s -> 7s: smooth ease-out from 4% to 85%
  if (elapsedSec <= 7) {
    const ratio = elapsedSec / 7;
    return 4 + 81 * (1 - Math.pow(1 - ratio, 1.25));
  }
  // 7s -> 10s (max 3s): steady climb from 85% to 99%
  if (elapsedSec <= 10) {
    const tailRatio = (elapsedSec - 7) / 3;
    return 85 + 14 * tailRatio;
  }
  return 99;
}

const SESSION_OPENS_KEY = "vc_session_pack_opens";

const BREAK_WARNING_VARIANTS = [
  {
    code: "PROTOCOLO // TOCA-CÉSPED",
    title: "¿Quizás necesitas un descansito, no?",
    body: (count: number) =>
      `Llevas ${count} packs seguidos en esta sesión... Respira hondo, bebe un sorbito de agua y suelta el ratón 5 segundos. Las cartas no se van a escapar.`,
    primaryBtn: "Vale, ya he bebido agua — Seguir",
    secondaryBtn: "Prometo que es el último (mentira)",
  },
  {
    code: "INTERVENCIÓN TÁCTICA // GUTACREW",
    title: "¡Alto ahí, máquina de abrir packs!",
    body: (count: number) =>
      `${count} packs del tirón ya cuenta como deporte de riesgo. Ni en Las Vegas pulsan tan rápido. Estira la espalda y vuelve con la mente fría a por esa Legendaria.`,
    primaryBtn: "He estirado la espalda — Continuar",
    secondaryBtn: "Uno más y lo dejo, en serio",
  },
  {
    code: "AVISO DE DOPAMINA CRÍTICA // RADIANTE",
    title: "Pausa obligatoria de coleccionista",
    body: (count: number) =>
      `Hemos detectado niveles peligrosos de vicio (${count} packs abiertos esta sesión). El escuadrón de @gutaardo16_ recomienda mirar por la ventana un momento.`,
    primaryBtn: "Acepto la intervención — Volver",
    secondaryBtn: "Solo estaba comprobando el Pity...",
  },
  {
    code: "ALERTA ANTI-VICIOS // SERVIDOR",
    title: "Tu dedo índice pide vacaciones",
    body: (count: number) =>
      `Llevas ${count} packs seguidos sin pestañear. ¿Seguro que no quieres hacer una pausita rápida antes de intentar invocar ese 0,05% de God Pack?`,
    primaryBtn: "Descanso completado — A seguir",
    secondaryBtn: "El God Pack está en el siguiente, lo sé",
  },
] as const;

function TakeABreakOverlay({
  packsOpened,
  variantIndex,
  onDismiss,
}: {
  packsOpened: number;
  variantIndex: number;
  onDismiss: () => void;
}) {
  const variant = BREAK_WARNING_VARIANTS[variantIndex % BREAK_WARNING_VARIANTS.length]!;
  const [countdown, setCountdown] = React.useState(4);

  React.useEffect(() => {
    playCaughtYouWarningSound();
  }, []);

  React.useEffect(() => {
    if (countdown <= 0) return;
    const t = window.setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-obsidian/92 p-4 backdrop-blur-xl"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-b from-crimson-950/90 via-graphite-950 to-obsidian p-7 text-center shadow-[0_0_90px_rgba(245,158,11,0.35)]">
        <div className="mx-auto flex h-16 w-16 animate-bounce items-center justify-center rounded-2xl border-2 border-amber-400/70 bg-amber-500/20 text-amber-300 shadow-[0_0_30px_rgba(245,158,11,0.4)]">
          <AlertTriangle className="h-8 w-8" />
        </div>

        <p className="mt-4 font-mono text-[11px] font-black uppercase tracking-[0.26em] text-amber-300">
          {variant.code}
        </p>

        <h2 className="mt-2 font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl">
          {variant.title}
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-slate-200">
          {variant.body(packsOpened)}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-obsidian/80 px-4 py-1.5 font-mono text-xs font-bold text-crimson-300">
          <Coffee className="h-3.5 w-3.5 text-amber-300" />
          Racha actual: {packsOpened} packs en esta sesión
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="button"
            size="md"
            variant="primary"
            disabled={countdown > 0}
            onClick={onDismiss}
            className="h-auto min-h-10 w-full whitespace-normal px-4 py-2.5 text-center leading-snug"
          >
            {countdown > 0 ? `Respira hondo... (${countdown}s)` : variant.primaryBtn}
          </Button>
          <Button
            type="button"
            size="md"
            variant="secondary"
            disabled={countdown > 0}
            onClick={onDismiss}
            className="h-auto min-h-10 w-full whitespace-normal px-4 py-2.5 text-center leading-snug"
          >
            {variant.secondaryBtn}
          </Button>
        </div>
      </div>
    </div>
  );
}

const OPENING_PHRASES_PHASE_1 = [
  "Desprecintando el pack táctico...",
  "Conectando con la bóveda de la GutaCrew...",
  "Plantando la Spike en el servidor...",
  "Escaneando tu suerte de hoy...",
  "Consultando a Cypher en las cámaras...",
  "Verificando permisos y saldo en servidor...",
] as const;

const OPENING_PHRASES_PHASE_2 = [
  "Invocando RNG criptográfico (¿saldrá el 0,05% de God Pack?)...",
  "Barajando miles de cartas de la colección...",
  "Calibrando el brillo holográfico...",
  "Comprobando si hoy toca Legendaria o drama...",
  "Tirando humo de Omen antes de revelar...",
  "Afinando la puntería del pack...",
] as const;

const OPENING_PHRASES_PHASE_3 = [
  "Sellando tus cartas en el álbum...",
  "Actualizando tu colección y logros...",
  "Contando cuántas son nuevas y cuántas repetidas...",
  "Guardando el botín en tu inventario...",
  "Sumando XP de coleccionista...",
] as const;

const OPENING_PHRASES_PHASE_4 = [
  "¡Casi listo! Preparando la revelación...",
  "¡3, 2, 1... ahí vienen tus cartas!",
  "¡Cruza los dedos, ya están saliendo!",
  "¡Último segundo, que no falte el hype!",
  "¡Desbloqueando las cartas ahora mismo!",
] as const;

function pickRandomPhrase(pool: readonly string[]): string {
  return pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!;
}

function OpeningProgressOverlay() {
  const [progress, setProgress] = React.useState(4);
  const [phrases] = React.useState(() => ({
    p1: pickRandomPhrase(OPENING_PHRASES_PHASE_1),
    p2: pickRandomPhrase(OPENING_PHRASES_PHASE_2),
    p3: pickRandomPhrase(OPENING_PHRASES_PHASE_3),
    p4: pickRandomPhrase(OPENING_PHRASES_PHASE_4),
  }));

  React.useEffect(() => {
    const startedAt = Date.now();
    let timerId: number | null = null;
    let cancelled = false;

    const scheduleTick = () => {
      const delayMs = 160 + Math.floor(Math.random() * 120);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const elapsedMs = Date.now() - startedAt;
        const target = computeTargetOpeningProgress(elapsedMs);
        const jitter = elapsedMs < 9500 ? (Math.random() - 0.35) * 1.6 : 0;
        const nextValue = Math.min(99, Math.round(target + jitter));

        setProgress((prev) => Math.max(prev, nextValue));

        if (elapsedMs < 10_500) {
          scheduleTick();
        }
      }, delayMs);
    };

    scheduleTick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-2xl border border-crimson-500/45 bg-graphite-900 p-6 shadow-[0_0_50px_rgba(255,46,76,0.22)]">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-wider text-white">
            <PackageOpen className="h-4 w-4 animate-pulse text-crimson-400" />
            Abriendo pack...
          </span>
          <span className="font-mono text-xs font-bold text-crimson-300">{progress}%</span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-crimson-600 via-crimson-400 to-amber-300 transition-all duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2.5 font-mono text-[11px] text-slate-400">
          {progress < 38
            ? phrases.p1
            : progress < 72
              ? phrases.p2
              : progress < 90
                ? phrases.p3
                : phrases.p4}
        </p>
      </div>
    </div>
  );
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PackShopClient({
  packs,
  initialWallet,
  initialFreePack,
  initialVouchers,
  initialPity,
  initialWatchTime,
}: {
  packs: PackCatalogDto[];
  initialWallet: WalletSnapshot;
  initialFreePack: FreePackCooldownDto;
  initialVouchers: PackVoucherDto[];
  initialPity: PityStatusDto;
  initialWatchTime: WatchTimeGateDto;
}) {
  const router = useRouter();
  const [syncedState, setSyncedState] = React.useState<{
    wallet: WalletSnapshot;
    freePack: FreePackCooldownDto;
    vouchers: PackVoucherDto[];
    pity: PityStatusDto;
    watchTime?: WatchTimeGateDto;
  } | null>(null);

  const baseWallet = syncedState?.wallet ?? initialWallet;
  const baseFreePack = syncedState?.freePack ?? initialFreePack;
  const baseVouchers = syncedState?.vouchers ?? initialVouchers;
  const basePity = syncedState?.pity ?? initialPity;
  const rawWatchTime = syncedState?.watchTime ?? initialWatchTime;
  const [previewWatchTimeLock, setPreviewWatchTimeLock] = React.useState(false);
  const watchTime = previewWatchTimeLock
    ? { ...rawWatchTime, isUnlocked: false }
    : rawWatchTime;

  const [walletOverride, setWalletOverride] = React.useState<{
    baseBalance: number;
    wallet: WalletSnapshot;
  } | null>(null);
  const wallet =
    walletOverride && walletOverride.baseBalance === baseWallet.balance
      ? walletOverride.wallet
      : baseWallet;

  const [localNextClaimAt, setLocalNextClaimAt] = React.useState<string | null>(null);
  const effectiveNextClaimAt = React.useMemo(() => {
    const serverMs = baseFreePack.nextClaimAt ? Date.parse(baseFreePack.nextClaimAt) : 0;
    const localMs = localNextClaimAt ? Date.parse(localNextClaimAt) : 0;
    const maxMs = Math.max(serverMs, localMs);
    return maxMs > 0 ? new Date(maxMs).toISOString() : null;
  }, [baseFreePack.nextClaimAt, localNextClaimAt]);

  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const [redeemedIds, setRedeemedIds] = React.useState<Set<string>>(() => new Set());
  const vouchers = React.useMemo(
    () => baseVouchers.filter((v) => !redeemedIds.has(v.id)),
    [baseVouchers, redeemedIds],
  );

  // Group identical single-pack vouchers (e.g., 10x Basic Pack from a bundle) into stacked cards
  const groupedVouchers = React.useMemo(() => {
    const singleStacks = new Map<string, PackVoucherDto[]>();
    const multiChoice: PackVoucherDto[] = [];
    for (const v of vouchers) {
      if (v.allowedPackCodes.length === 1) {
        const key = `${v.source}:${v.allowedPackCodes[0]}`;
        const list = singleStacks.get(key) ?? [];
        list.push(v);
        singleStacks.set(key, list);
      } else {
        multiChoice.push(v);
      }
    }
    return {
      multiChoice,
      singleStacks: Array.from(singleStacks.values()),
    };
  }, [vouchers]);

  const [selectedPackByVoucher, setSelectedPackByVoucher] = React.useState<Record<string, string>>(
    {},
  );
  const [openingPackId, setOpeningPackId] = React.useState<string | null>(null);
  const [buyingBundleKey, setBuyingBundleKey] = React.useState<string | null>(null);
  const [bundleNotice, setBundleNotice] = React.useState<string | null>(null);
  const [claimingFree, setClaimingFree] = React.useState(false);
  const [redeemingVoucherId, setRedeemingVoucherId] = React.useState<string | null>(null);
  const [sellingVoucherId, setSellingVoucherId] = React.useState<string | null>(null);
  const [sellQtyByStackKey, setSellQtyByStackKey] = React.useState<Record<string, number>>({});
  const [claimingDaily, setClaimingDaily] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeOpening, setActiveOpening] = React.useState<PackOpeningResultDto | null>(null);
  const [breakWarning, setBreakWarning] = React.useState<{
    packsOpened: number;
    variantIndex: number;
  } | null>(null);
  const lastBreakWarningAtRef = React.useRef<number>(0);
  const isOpeningInFlight =
    openingPackId !== null ||
    buyingBundleKey !== null ||
    claimingFree ||
    redeemingVoucherId !== null;

  const [localPity, setLocalPity] = React.useState<{
    baseCounter: number;
    pity: PityStatusDto;
  } | null>(null);
  const pity =
    localPity && localPity.baseCounter === basePity.counter ? localPity.pity : basePity;

  const packByCode = React.useMemo(() => new Map(packs.map((p) => [p.code, p])), [packs]);

  // Real-time sync with Twitch !pack, shared cooldown, watch-time GC, and Twitch sub/bits vouchers
  const isOpeningRef = React.useRef(isOpeningInFlight);
  React.useEffect(() => {
    isOpeningRef.current = isOpeningInFlight;
  }, [isOpeningInFlight]);

  const syncFromServer = React.useCallback(async () => {
    if (isOpeningRef.current || document.visibilityState !== "visible") return;
    try {
      const res = await fetch("/api/v1/packs/sync", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: {
          wallet: WalletSnapshot;
          freePack: FreePackCooldownDto;
          vouchers: PackVoucherDto[];
          pity: PityStatusDto;
          watchTime?: WatchTimeGateDto;
        };
      };
      if (json.data) {
        setSyncedState(json.data);
        setNowMs(Date.now());
      }
    } catch {
      // Ignore transient background sync errors
    }
  }, []);

  React.useEffect(() => {
    const interval = window.setInterval(() => {
      void syncFromServer();
    }, 12_000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void syncFromServer();
      }
    };

    const onForceSync = () => {
      void syncFromServer();
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    window.addEventListener("vc:packs-sync", onForceSync);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onVisibilityOrFocus);
      window.removeEventListener("vc:packs-sync", onForceSync);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [syncFromServer]);

  // Live 1-second ticking clock ONLY while a cooldown target timestamp is active
  React.useEffect(() => {
    if (!effectiveNextClaimAt) return;
    const targetMs = Date.parse(effectiveNextClaimAt);
    if (Number.isNaN(targetMs) || targetMs <= Date.now()) return;

    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= targetMs) {
        window.clearInterval(interval);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [effectiveNextClaimAt]);

  const remainingSeconds = React.useMemo(() => {
    if (!effectiveNextClaimAt) return 0;
    const targetMs = Date.parse(effectiveNextClaimAt);
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  }, [effectiveNextClaimAt, nowMs]);

  const canClaimFreeNow = remainingSeconds === 0;
  const isAnyBusy =
    openingPackId !== null ||
    buyingBundleKey !== null ||
    claimingFree ||
    redeemingVoucherId !== null;

  async function handleClaimDaily() {
    if (claimingDaily || !wallet.dailyClaim.canClaim) return;
    setClaimingDaily(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/wallet/daily-claim", {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      const json = (await res.json()) as {
        data?: { creditedAmount: number; balanceAfter: number };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo reclamar el bono diario.");
      }

      setWalletOverride({
        baseBalance: initialWallet.balance,
        wallet: {
          ...wallet,
          balance: json.data.balanceAfter,
          lifetimeEarned: wallet.lifetimeEarned + json.data.creditedAmount,
          dailyClaim: {
            ...wallet.dailyClaim,
            canClaim: false,
            nextClaimAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          },
        },
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al reclamar GutoCredits.");
    } finally {
      setClaimingDaily(false);
    }
  }

  async function handleClaimFreePack() {
    if (isAnyBusy || !canClaimFreeNow) return;
    setClaimingFree(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/packs/free-claim", {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto;
        error?: {
          message?: string;
          details?: { remainingSeconds?: number; nextClaimAt?: string };
        };
      };

      if (!res.ok || !json.data) {
        if (json.error?.details?.nextClaimAt) {
          setLocalNextClaimAt(json.error.details.nextClaimAt);
          setNowMs(Date.now());
        }
        throw new Error(json.error?.message ?? "No se pudo reclamar el pack gratis.");
      }

      const nextClaimAt = new Date(
        Date.now() + initialFreePack.cooldownSeconds * 1000,
      ).toISOString();
      setLocalNextClaimAt(nextClaimAt);
      setNowMs(Date.now());
      if (json.data.pity) {
        setLocalPity({ baseCounter: initialPity.counter, pity: json.data.pity });
      }
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al reclamar el pack gratis.");
    } finally {
      setClaimingFree(false);
    }
  }

  async function handleRedeemVoucher(voucher: PackVoucherDto) {
    if (isAnyBusy) return;
    const chosenCode = selectedPackByVoucher[voucher.id] ?? voucher.allowedPackCodes[0];
    if (!chosenCode) return;

    setRedeemingVoucherId(voucher.id);
    setError(null);

    try {
      const res = await fetch(`/api/v1/packs/vouchers/${voucher.id}/redeem`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ packCode: chosenCode }),
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo canjear el pack gratis.");
      }

      setRedeemedIds((prev) => {
        const next = new Set(prev);
        next.add(voucher.id);
        return next;
      });
      if (json.data.pity) {
        setLocalPity({ baseCounter: initialPity.counter, pity: json.data.pity });
      }
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al canjear el pack.");
    } finally {
      setRedeemingVoucherId(null);
    }
  }

  async function handleRedeemVoucherStack(stack: PackVoucherDto[], packCode: string) {
    if (isAnyBusy || stack.length === 0) return;
    const ids = stack.slice(0, 20).map((v) => v.id);
    setRedeemingVoucherId(ids[0] ?? "bulk");
    setError(null);
    setBundleNotice(null);

    try {
      const res = await fetch("/api/v1/packs/vouchers/redeem-bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ voucherIds: ids, packCode }),
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto & { redeemedVoucherIds: string[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudieron abrir los packs del lote.");
      }

      setRedeemedIds((prev) => {
        const next = new Set(prev);
        for (const id of json.data!.redeemedVoucherIds) next.add(id);
        return next;
      });
      if (json.data.pity) {
        setLocalPity({ baseCounter: initialPity.counter, pity: json.data.pity });
      }
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al abrir los packs.");
    } finally {
      setRedeemingVoucherId(null);
    }
  }

  async function handleSellVoucher(voucher: PackVoucherDto, chosenPackCode?: string) {
    if (isAnyBusy) return;
    setSellingVoucherId(voucher.id);
    setError(null);
    setBundleNotice(null);

    try {
      const res = await fetch(`/api/v1/packs/vouchers/${voucher.id}/sell`, {
        method: "POST",
        ...(chosenPackCode
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ packCode: chosenPackCode }),
            }
          : {}),
      });
      const json = (await res.json()) as {
        data?: { voucherId: string; coinsEarned: number; balanceAfter: number; label: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo vender el pack.");
      }

      setRedeemedIds((prev) => {
        const next = new Set(prev);
        next.add(voucher.id);
        return next;
      });
      setWalletOverride({
        baseBalance: initialWallet.balance,
        wallet: {
          ...wallet,
          balance: json.data.balanceAfter,
          lifetimeEarned: wallet.lifetimeEarned + json.data.coinsEarned,
        },
      });
      setBundleNotice(
        `Pack vendido correctamente: +${json.data.coinsEarned.toLocaleString("es-ES")} GC añadidos a tu saldo.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al vender el pack.");
    } finally {
      setSellingVoucherId(null);
    }
  }

  async function handleSellVoucherStack(stack: PackVoucherDto[], quantityToSell: number) {
    if (isAnyBusy || stack.length === 0) return;
    const count = Math.max(1, Math.min(stack.length, Math.min(50, quantityToSell)));
    const ids = stack.slice(0, count).map((v) => v.id);
    setSellingVoucherId(ids[0] ?? "bulk-sell");
    setError(null);
    setBundleNotice(null);

    try {
      const res = await fetch("/api/v1/packs/vouchers/sell-bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voucherIds: ids }),
      });
      const json = (await res.json()) as {
        data?: {
          soldVoucherIds: string[];
          soldCount: number;
          coinsEarned: number;
          balanceAfter: number;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudieron vender los packs seleccionados.");
      }

      setRedeemedIds((prev) => {
        const next = new Set(prev);
        for (const id of json.data!.soldVoucherIds) next.add(id);
        return next;
      });
      setWalletOverride({
        baseBalance: initialWallet.balance,
        wallet: {
          ...wallet,
          balance: json.data.balanceAfter,
          lifetimeEarned: wallet.lifetimeEarned + json.data.coinsEarned,
        },
      });
      setBundleNotice(
        `¡${json.data.soldCount} pack${json.data.soldCount > 1 ? "s" : ""} vendido${json.data.soldCount > 1 ? "s" : ""}! +${json.data.coinsEarned.toLocaleString("es-ES")} GC añadidos a tu saldo.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al vender los packs.");
    } finally {
      setSellingVoucherId(null);
    }
  }

  async function handleBuyBundle(pack: PackCatalogDto, quantity: PackBundleQuantity) {
    if (isAnyBusy) return;
    const key = `${pack.id}:${quantity}`;
    setBuyingBundleKey(key);
    setError(null);
    setBundleNotice(null);

    try {
      const res = await fetch(`/api/v1/packs/${pack.id}/buy-bundle`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ quantity }),
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto & {
          bundle?: {
            quantity: number;
            discountPct: number;
            savings: number;
          };
        };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo comprar el lote de packs.");
      }

      setWalletOverride({
        baseBalance: initialWallet.balance,
        wallet: {
          ...wallet,
          balance: json.data.balanceAfter,
          lifetimeSpent: wallet.lifetimeSpent + json.data.costPaid,
        },
      });
      if (json.data.pity) {
        setLocalPity({ baseCounter: initialPity.counter, pity: json.data.pity });
      }
      if (json.data.bundle) {
        setBundleNotice(
          `¡Lote x${json.data.bundle.quantity} (${json.data.items.length} cartas) abierto por ${json.data.costPaid.toLocaleString("es-ES")} GC (ahorraste ${json.data.bundle.savings.toLocaleString("es-ES")} GC · -${json.data.bundle.discountPct}%)!`,
        );
      }
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al comprar el lote.");
    } finally {
      setBuyingBundleKey(null);
    }
  }

  async function handleOpenPack(pack: PackCatalogDto) {
    if (isAnyBusy) return;
    setOpeningPackId(pack.id);
    setError(null);

    try {
      const res = await fetch(`/api/v1/packs/${pack.id}/open`, {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo abrir el pack.");
      }

      setWalletOverride({
        baseBalance: initialWallet.balance,
        wallet: {
          ...wallet,
          balance: json.data.balanceAfter,
          lifetimeSpent: wallet.lifetimeSpent + json.data.costPaid,
        },
      });
      if (json.data.pity) {
        setLocalPity({ baseCounter: initialPity.counter, pity: json.data.pity });
      }
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al abrir el pack.");
    } finally {
      setOpeningPackId(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Economy & Daily Claim Header */}
      <TacticalPanel className="border-crimson-500/35">
        <TacticalPanelContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <Badge variant="crimson">
              <PackageOpen className="h-3 w-3" />
              Arsenal de Packs · @gutaardo16_
            </Badge>
            <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
              Abrir Packs Coleccionables
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Reclama tu pack gratis cada 10 minutos aquí o con{" "}
              <strong className="text-crimson-300">!pack</strong> en Twitch, canjea packs de
              bienvenida/subs/bits o usa tus GutoCredits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson-300">
                Tu Saldo
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xl font-bold text-white">
                <Coins className="h-4 w-4 text-crimson-400" />
                {wallet.balance.toLocaleString("es-ES")} GC
              </p>
            </div>

            <Button
              type="button"
              variant={wallet.dailyClaim.canClaim ? "primary" : "secondary"}
              disabled={!wallet.dailyClaim.canClaim || claimingDaily}
              onClick={handleClaimDaily}
            >
              <Gift className="h-4 w-4" />
              {claimingDaily
                ? "Reclamando..."
                : wallet.dailyClaim.canClaim
                  ? `Bono Diario en Directo (+${wallet.dailyClaim.amount} GC)`
                  : "Bono Diario Reclamado"}
            </Button>

            <Button asChild variant="outline" size="md">
              <Link href="/inventory">
                <Shield className="h-4 w-4" />
                Inventario
              </Link>
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {error ? <ErrorBanner message={error} /> : null}
      {rawWatchTime.isAdminBypass ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-500/35 bg-purple-950/25 px-4 py-2.5 text-xs text-purple-200">
          <div className="flex items-center gap-2">
            <Tv className="h-4 w-4 shrink-0 text-purple-400" />
            <span>
              <strong>Bloqueo diario de directo activo:</strong> los viewers necesitan{" "}
              <strong className="text-white">{rawWatchTime.requiredMinutes} min hoy</strong> en
              Twitch para abrir packs en la web (se reinicia cada día · tú estás exento como Admin ·
              llevas <span className="font-mono">{rawWatchTime.watchedMinutes}m hoy</span>).
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setPreviewWatchTimeLock((prev) => !prev)}
          >
            {previewWatchTimeLock ? "Salir de vista previa" : "Ver como viewer bloqueado"}
          </Button>
        </div>
      ) : null}
      {!watchTime.isUnlocked ? (
        <div className="rounded-xl border border-purple-500/45 bg-gradient-to-r from-purple-950/50 via-graphite-900 to-graphite-950 p-5 shadow-[0_0_30px_rgba(168,85,247,0.18)]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-purple-400/40 bg-purple-500/15 text-purple-300">
                <Tv className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-black uppercase tracking-wider text-purple-200">
                  Requisito diario del directo: mínimo {watchTime.requiredMinutes} min hoy en Twitch (+50 GC de regalo)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Cada día necesitas haber visto al menos{" "}
                  <strong className="text-white">{watchTime.requiredMinutes} minutos hoy</strong> el
                  directo de <strong className="text-purple-300">@gutaardo16_</strong> en Twitch
                  (se suma automáticamente cada 5 min mientras estás en el chat en directo y se
                  reinicia cada 24h). Al llegar a {watchTime.requiredMinutes} min se desbloquean los
                  packs y recibes{" "}
                  <strong className="text-amber-300">+50 GC de recompensa</strong>.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="font-mono text-sm font-bold text-purple-200">
                {watchTime.watchedMinutes} / {watchTime.requiredMinutes} min
              </span>
              <Button asChild size="sm" variant="secondary">
                <a
                  href="https://www.twitch.tv/gutaardo16_"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Tv className="h-3.5 w-3.5" />
                  Ir al directo
                </a>
              </Button>
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 to-crimson-400 transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round((watchTime.watchedMinutes / Math.max(1, watchTime.requiredMinutes)) * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : null}
      {bundleNotice ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3 text-sm font-medium text-emerald-200">
          <Tag className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{bundleNotice}</span>
        </div>
      ) : null}

      {/* Shared Free Pack Banner (First Interactive Element — Synced Web + !pack Twitch) */}
      <TacticalPanel
        className={cn(
          "border-2 transition-colors",
          canClaimFreeNow
            ? "border-emerald-500/60 bg-gradient-to-r from-emerald-950/35 via-graphite-900 to-graphite-950 shadow-[0_0_30px_rgba(16,185,129,0.14)]"
            : "border-white/15 bg-graphite-900/80",
        )}
      >
        <TacticalPanelContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border bg-obsidian",
                canClaimFreeNow
                  ? "border-emerald-400/60 shadow-[0_0_20px_rgba(16,185,129,0.28)]"
                  : "border-white/15 opacity-75",
              )}
            >
              <Image
                src="/packs/basic-pack.jpg"
                alt="Pack Táctico Básico"
                fill
                unoptimized
                sizes="80px"
                className="object-cover object-center"
              />
              <span
                className={cn(
                  "absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded-md border bg-obsidian/90",
                  canClaimFreeNow
                    ? "border-emerald-400/60 text-emerald-300"
                    : "border-white/15 text-slate-400",
                )}
              >
                <Clock className="h-3 w-3" />
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={canClaimFreeNow ? "uncommon" : "default"}>
                  Gratis cada {Math.round(baseFreePack.cooldownSeconds / 60)} min
                </Badge>
                <span className="text-[11px] font-medium text-slate-400">
                  Sincronizado con <code className="text-crimson-300">!pack</code> en Twitch
                </span>
              </div>
              <h2 className="mt-1.5 font-display text-xl font-black uppercase tracking-wide text-white">
                Pack Táctico Básico (5 cartas)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Ábrelo aquí o en el directo de{" "}
                <strong className="text-purple-300">@gutaardo16_</strong> (tarda &lt;10 s, evita
                spam). Pueden tocar repetidas:{" "}
                <Link
                  href="/inventory"
                  className="font-semibold text-amber-300 underline decoration-amber-400/50 hover:text-amber-200"
                >
                  véndelas por GutoCredits
                </Link>{" "}
                en tu inventario.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {!canClaimFreeNow ? (
              <div className="rounded-lg border border-white/10 bg-obsidian/80 px-4 py-2 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Próximo gratis en
                </p>
                <p className="font-mono text-xl font-bold text-crimson-300">
                  {formatClock(remainingSeconds)}
                </p>
              </div>
            ) : null}

            <Button
              type="button"
              size="lg"
              variant={canClaimFreeNow && watchTime.isUnlocked ? "primary" : "secondary"}
              disabled={!canClaimFreeNow || !watchTime.isUnlocked || isAnyBusy}
              onClick={handleClaimFreePack}
              className={cn(
                canClaimFreeNow &&
                  watchTime.isUnlocked &&
                  "bg-emerald-600 text-white shadow-[0_0_24px_rgba(16,185,129,0.35)] hover:bg-emerald-500",
              )}
            >
              <PackageOpen className="h-4 w-4" />
              {claimingFree
                ? "Abriendo..."
                : !watchTime.isUnlocked
                  ? `Requiere ${watchTime.requiredMinutes}m (${watchTime.watchedMinutes}/${watchTime.requiredMinutes})`
                  : canClaimFreeNow
                    ? "Reclamar Pack Gratis"
                    : "En espera"}
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Legendary Pity Protection Progress Strip */}
      <div
        className={cn(
          "rounded-xl border px-5 py-4",
          pity.nextPackGuaranteedLegendary
            ? "border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-crimson-500/10 to-graphite-900 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
            : pity.bonusLegendaryPct > 0
              ? "border-crimson-500/45 bg-graphite-900/85"
              : "border-white/10 bg-graphite-900/70",
        )}
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Crown
              className={cn(
                "h-4 w-4 shrink-0",
                pity.nextPackGuaranteedLegendary ? "text-amber-300" : "text-crimson-400",
              )}
            />
            <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Protección de Mala Suerte (Pity Legendaria)
            </span>
            {pity.nextPackGuaranteedLegendary ? (
              <Badge variant="legendary">¡Siguiente pack = 70% Legendaria!</Badge>
            ) : pity.bonusLegendaryPct > 0 ? (
              <Badge variant="crimson">Soft Pity activo (+{pity.bonusLegendaryPct}% Legendaria)</Badge>
            ) : null}
          </div>
          <span className="font-mono text-xs font-bold text-slate-200">
            {pity.counter} / {pity.hardCap} packs sin Legendaria
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              pity.nextPackGuaranteedLegendary
                ? "bg-gradient-to-r from-amber-400 to-crimson-500"
                : "bg-gradient-to-r from-crimson-600 to-crimson-400",
            )}
            style={{ width: `${Math.min(100, Math.round((pity.counter / pity.hardCap) * 100))}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          A partir del pack {pity.softStart} sin Legendaria sube +5% tu probabilidad cada pack, y en
          el pack {pity.hardCap} alcanzas el tope de protección:{" "}
          <strong>{pity.hardCapLegendaryPct}% de probabilidad de Legendaria</strong>. Tras abrir el
          pack {pity.hardCap} (salga Legendaria o no), el contador vuelve a 0 y el pack 16 empieza
          un nuevo ciclo de 1 a {pity.hardCap} (cuenta tanto en web como con{" "}
          <code className="text-slate-200">!pack</code>).
        </p>
      </div>

      {/* Pending Free, Bundle & Choice Pack Vouchers */}
      {vouchers.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
                Recompensas y lotes listos para abrir
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-black uppercase tracking-wide text-white">
                Tus Packs Listos para Abrir ({vouchers.length})
              </h2>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Stacked Single-Pack Vouchers (Welcome, 500 Bits, Discounted x5/x10 Bundles) */}
            {groupedVouchers.singleStacks.map((stack) => {
              const nextVoucher = stack[0]!;
              const packCode = nextVoucher.allowedPackCodes[0] ?? "BASIC_PACK";
              const packMeta = packByCode.get(packCode);
              const thumbUrl = packMeta
                ? resolvePackArtwork(packMeta)
                : (PACK_ARTWORK_FALLBACK[packCode] ?? null);
              const isRedeeming = redeemingVoucherId === nextVoucher.id;
              const isBundle = nextVoucher.source === "BUNDLE_PURCHASE";

              return (
                <TacticalPanel
                  key={`${nextVoucher.source}:${packCode}`}
                  className={cn(
                    isBundle
                      ? "border-crimson-500/50 bg-gradient-to-br from-crimson-500/[0.09] via-graphite-900 to-graphite-950"
                      : "border-amber-400/50 bg-gradient-to-br from-amber-500/[0.08] via-graphite-900 to-graphite-950",
                  )}
                >
                  <TacticalPanelContent className="flex flex-col justify-between gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {thumbUrl ? (
                          <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-obsidian">
                            <Image
                              src={thumbUrl}
                              alt={packMeta?.name ?? packCode}
                              fill
                              sizes="64px"
                              className="object-cover object-center"
                            />
                          </div>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300">
                            {nextVoucher.source === "TWITCH_BITS" ? (
                              <Gem className="h-5 w-5" />
                            ) : isBundle ? (
                              <Layers className="h-5 w-5 text-crimson-300" />
                            ) : (
                              <Ticket className="h-5 w-5" />
                            )}
                          </div>
                        )}
                        <div>
                          <p className="font-display text-base font-bold uppercase tracking-wide text-white">
                            {packMeta?.name ?? nextVoucher.label}
                          </p>
                          <p className="text-xs text-slate-400">
                            {isBundle
                              ? `Comprado con descuento · ${stack.length} sobre${stack.length > 1 ? "s" : ""} listo${stack.length > 1 ? "s" : ""} para abrir`
                              : nextVoucher.label}
                          </p>
                        </div>
                      </div>
                      <Badge variant={isBundle ? "crimson" : "legendary"}>
                        x{stack.length} {isBundle ? "LOTE" : "GRATIS"}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <span className="font-mono text-xs text-slate-400">
                        {packMeta ? `${packMeta.cardsCount} cartas por pack` : "Listo para abrir"}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {(() => {
                          const stackKey = `${nextVoucher.source}:${packCode}`;
                          const maxSell = Math.min(stack.length, 50);
                          const chosenQty = Math.max(
                            1,
                            Math.min(maxSell, sellQtyByStackKey[stackKey] ?? 1),
                          );
                          const unitSell = computePackVoucherSellValue(
                            nextVoucher.allowedPackCodes,
                            new Map(
                              packs.map((p) => [
                                p.code,
                                {
                                  costGutocoins: p.costGutocoins,
                                  cardsCount: p.cardsCount,
                                  guaranteedSlots: p.guaranteedSlots,
                                },
                              ]),
                            ),
                          );
                          const totalSellCoins = unitSell * chosenQty;
                          return (
                            <div className="flex items-center gap-1.5">
                              {stack.length > 1 ? (
                                <input
                                  type="number"
                                  aria-label="Cantidad de packs a vender"
                                  min={1}
                                  max={maxSell}
                                  value={chosenQty}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      1,
                                      Math.min(maxSell, Number.parseInt(e.target.value, 10) || 1),
                                    );
                                    setSellQtyByStackKey((prev) => ({ ...prev, [stackKey]: val }));
                                  }}
                                  className="h-8 w-14 rounded-md border border-white/15 bg-obsidian/90 px-2 text-center font-mono text-xs text-white"
                                />
                              ) : null}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  chosenQty > 1
                                    ? handleSellVoucherStack(stack, chosenQty)
                                    : handleSellVoucher(nextVoucher)
                                }
                                title="Vende packs sin abrir por GutoCredits (60% de su valor)"
                              >
                                <Coins className="h-3.5 w-3.5 text-amber-300" />
                                {sellingVoucherId === nextVoucher.id
                                  ? "Vendiendo..."
                                  : stack.length > 1
                                    ? `Vender ${chosenQty} (+${totalSellCoins.toLocaleString("es-ES")} GC)`
                                    : `Vender (+${unitSell.toLocaleString("es-ES")} GC)`}
                              </Button>
                            </div>
                          );
                        })()}
                        {stack.length > 1 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={!watchTime.isUnlocked || isAnyBusy}
                            onClick={() => handleRedeemVoucherStack(stack, packCode)}
                          >
                            <Layers className="h-3.5 w-3.5" />
                            {!watchTime.isUnlocked
                              ? `Requiere ${watchTime.requiredMinutes}m en directo`
                              : `Abrir todos (${Math.min(stack.length, 20)} · ${Math.min(stack.length, 20) * (packMeta?.cardsCount ?? 5)} cartas)`}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          disabled={!watchTime.isUnlocked || isAnyBusy}
                          onClick={() => handleRedeemVoucher(nextVoucher)}
                        >
                          <Sparkles className="h-4 w-4" />
                          {isRedeeming
                            ? "Abriendo..."
                            : !watchTime.isUnlocked
                              ? `Requiere ${watchTime.requiredMinutes}m`
                              : stack.length > 1
                                ? `Abrir 1`
                                : "Abrir ahora"}
                        </Button>
                      </div>
                    </div>
                  </TacticalPanelContent>
                </TacticalPanel>
              );
            })}

            {/* Multi-Choice Vouchers (Twitch Sub 2x Choice Packs) */}
            {groupedVouchers.multiChoice.map((voucher) => {
              const chosenCode =
                selectedPackByVoucher[voucher.id] ?? voucher.allowedPackCodes[0] ?? "BASIC_PACK";
              const isRedeeming = redeemingVoucherId === voucher.id;

              return (
                <TacticalPanel
                  key={voucher.id}
                  className="border-amber-400/50 bg-gradient-to-br from-amber-500/[0.08] via-graphite-900 to-graphite-950"
                >
                  <TacticalPanelContent className="flex flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300">
                          {voucher.source === "TWITCH_SUB" ? (
                            <Crown className="h-5 w-5" />
                          ) : (
                            <Ticket className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-display text-base font-bold uppercase tracking-wide text-white">
                            {voucher.label}
                          </p>
                          <p className="text-xs text-slate-400">
                            Elige la calidad del pack que quieres abrir gratis (0 GC)
                          </p>
                        </div>
                      </div>
                      <Badge variant="legendary">GRATIS</Badge>
                    </div>

                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Elige tu pack:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {voucher.allowedPackCodes.map((code) => {
                          const packMeta = packByCode.get(code);
                          const thumbUrl = packMeta
                            ? resolvePackArtwork(packMeta)
                            : (PACK_ARTWORK_FALLBACK[code] ?? null);
                          const selected = chosenCode === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              onClick={() =>
                                setSelectedPackByVoucher((prev) => ({
                                  ...prev,
                                  [voucher.id]: code,
                                }))
                              }
                              className={cn(
                                "flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer",
                                selected
                                  ? "border-amber-400 bg-amber-500/15 text-white ring-1 ring-amber-400/50"
                                  : "border-white/10 bg-obsidian/70 text-slate-300 hover:border-white/25",
                              )}
                            >
                              {thumbUrl ? (
                                <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded border border-white/10 bg-obsidian">
                                  <Image
                                    src={thumbUrl}
                                    alt={packMeta?.name ?? code}
                                    fill
                                    sizes="48px"
                                    className="object-cover object-center"
                                  />
                                </div>
                              ) : null}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold uppercase">
                                  {packMeta?.name ?? code}
                                </p>
                                <p className="mt-0.5 truncate text-[10px] text-slate-400">
                                  {packMeta
                                    ? `${packMeta.cardsCount} cartas${packMeta.guaranteedMinRarity ? ` · ${packMeta.guaranteedMinRarity.name}+` : ""}`
                                    : "pack elegible"}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isAnyBusy}
                        onClick={() => handleSellVoucher(voucher, chosenCode)}
                        title="Valor proporcional al precio y contenido del pack seleccionado"
                      >
                        <Coins className="h-3.5 w-3.5 text-amber-300" />
                        {sellingVoucherId === voucher.id
                          ? "Vendiendo..."
                          : `Vender (+${computePackVoucherSellValue(
                              [chosenCode],
                              new Map(
                                packs.map((p) => [
                                  p.code,
                                  {
                                    costGutocoins: p.costGutocoins,
                                    cardsCount: p.cardsCount,
                                    guaranteedSlots: p.guaranteedSlots,
                                  },
                                ]),
                              ),
                            ).toLocaleString("es-ES")} GC)`}
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        disabled={!watchTime.isUnlocked || isAnyBusy}
                        onClick={() => handleRedeemVoucher(voucher)}
                      >
                        <Sparkles className="h-4 w-4" />
                        {isRedeeming
                          ? "Canjeando..."
                          : !watchTime.isUnlocked
                            ? `Requiere ${watchTime.requiredMinutes}m (${watchTime.watchedMinutes}/${watchTime.requiredMinutes})`
                            : `Abrir ${packByCode.get(chosenCode)?.name ?? chosenCode} Gratis`}
                      </Button>
                    </div>
                  </TacticalPanelContent>
                </TacticalPanel>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Booster Pack Cards Grid */}
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-crimson-400">
            Tienda de GutoCredits · Agrupaciones y Probabilidades
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-black uppercase tracking-wide text-white">
            Todos los Packs y sus Probabilidades
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Dependiendo del tipo de pack y la agrupación de cartas, cambian las probabilidades de
            rareza y las cartas garantizadas. Todas las aperturas usan RNG criptográfico en servidor.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {packs.map((pack) => {
            const canAfford = wallet.balance >= pack.costGutocoins;
            const isOpening = openingPackId === pack.id;
            const disabled = !pack.isAvailableNow || !canAfford || !watchTime.isUnlocked || isAnyBusy;

            return (
              <TacticalPanel
                key={pack.id}
                className={cn(
                  "flex flex-col justify-between transition-all",
                  PACK_ACCENTS[pack.packType] ?? "border-white/15",
                )}
              >
                <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
                  <div className="flex flex-1 flex-col gap-4">
                    <div className="flex h-7 items-center justify-between gap-2">
                      <Badge variant="default" className="shrink-0">
                        {pack.cardsCount} cartas
                      </Badge>
                      <Badge
                        variant="default"
                        className={cn(
                          "truncate",
                          pack.packType === "RADIANT_PACK" &&
                            "border-amber-400/50 bg-amber-500/15 text-amber-200",
                          pack.packType === "LEGENDARY_PACK" &&
                            "border-crimson-500/55 bg-crimson-500/15 text-crimson-200",
                          pack.packType === "EVENT_PACK" &&
                            "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
                          pack.packType === "SPECIAL_PACK" &&
                            "border-purple-400/50 bg-purple-500/15 text-purple-200",
                        )}
                      >
                        {({
                          BASIC_PACK: "Calidad Normal",
                          PREMIUM_PACK: "Calidad Ampliada",
                          SPECIAL_PACK: "Calidad Élite",
                          EVENT_PACK: "Calidad Ascendente",
                          LEGENDARY_PACK: "Calidad Legendaria",
                          RADIANT_PACK: "Calidad Suprema",
                        }[pack.code] ??
                          PACK_TIER_LABELS[pack.code] ??
                          "Calidad Normal")}
                      </Badge>
                    </div>

                    {/* Pack 3D Foil Artwork */}
                    {(() => {
                      const artworkUrl = resolvePackArtwork(pack);
                      return (
                        <div className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/10 bg-obsidian">
                          {artworkUrl ? (
                            <Image
                              src={artworkUrl}
                              alt={pack.name}
                              fill
                              sizes="(max-width: 768px) 92vw, (max-width: 1200px) 46vw, 30vw"
                              className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-graphite-800 via-obsidian to-graphite-950">
                              <div className="tactical-clip flex h-16 w-16 items-center justify-center border border-crimson-500/45 bg-graphite-900 shadow-[0_0_30px_rgba(225,29,72,0.25)]">
                                <PackageOpen className="h-8 w-8 text-crimson-400" />
                              </div>
                            </div>
                          )}
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-obsidian/85 via-obsidian/30 to-transparent" />
                          <span className="absolute right-2.5 bottom-2 rounded bg-obsidian/80 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-300 ring-1 ring-white/10 backdrop-blur-sm">
                            {pack.code.replace("_PACK", "")}
                          </span>
                        </div>
                      );
                    })()}

                    <div className="flex-1">
                      <h3 className="font-display text-xl font-black uppercase tracking-wide text-white">
                        {pack.name}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                        {pack.description}
                      </p>
                    </div>

                    {/* Server-authoritative drop probabilities with visual bars */}
                    <div className="mt-auto flex flex-col gap-2 rounded-lg border border-white/8 bg-obsidian/70 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Probabilidades por carta
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {pack.probabilities.map((prob) => (
                          <div key={prob.rarityId} className="flex items-center gap-2 text-[11px]">
                            <span className="w-20 truncate text-slate-300">{prob.name}</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, prob.probabilityPct)}%`,
                                  backgroundColor: prob.colorHex,
                                }}
                              />
                            </div>
                            <span className="w-10 text-right font-mono font-bold text-white">
                              {prob.probabilityPct}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 font-mono text-lg font-bold text-white">
                        <Coins className="h-4 w-4 text-crimson-400" />
                        {pack.costGutocoins === 0
                          ? "GRATIS"
                          : `${pack.costGutocoins.toLocaleString("es-ES")} GC`}
                      </div>

                      <Button
                        type="button"
                        size="md"
                        disabled={disabled}
                        onClick={() => handleOpenPack(pack)}
                      >
                        {isOpening
                          ? "Abriendo..."
                          : !pack.isAvailableNow
                            ? "No disponible"
                            : !watchTime.isUnlocked
                              ? `Requiere ${watchTime.requiredMinutes}m`
                              : !canAfford
                                ? "Saldo insuficiente"
                                : "Abrir 1 Pack"}
                      </Button>
                    </div>

                    {/* Discounted Pack Bundles (x5 -10% & x10 -20%) */}
                    {pack.costGutocoins > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {PACK_BUNDLE_TIERS.map((tier) => {
                          const pricing = computePackBundlePricing(pack.costGutocoins, tier.quantity);
                          const canAffordBundle = wallet.balance >= pricing.finalTotal;
                          const bundleKey = `${pack.id}:${tier.quantity}`;
                          const isBuyingThis = buyingBundleKey === bundleKey;
                          const bundleDisabled = !pack.isAvailableNow || !canAffordBundle || isAnyBusy;

                          return (
                            <button
                              key={tier.quantity}
                              type="button"
                              disabled={bundleDisabled}
                              onClick={() => handleBuyBundle(pack, tier.quantity)}
                              className={cn(
                                "flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-all",
                                bundleDisabled
                                  ? "cursor-not-allowed border-white/8 bg-obsidian/45 opacity-50"
                                  : tier.quantity === 10
                                    ? "cursor-pointer border-amber-400/45 bg-amber-500/10 hover:border-amber-300 hover:bg-amber-500/20"
                                    : "cursor-pointer border-white/15 bg-obsidian/75 hover:border-crimson-400/60 hover:bg-white/[0.06]",
                              )}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span className="font-display text-xs font-black uppercase text-white">
                                  {isBuyingThis ? "Comprando..." : `Lote x${tier.quantity}`}
                                </span>
                                <span
                                  className={cn(
                                    "rounded px-1 py-0.5 font-mono text-[9px] font-extrabold",
                                    tier.quantity === 10
                                      ? "bg-amber-400/20 text-amber-300"
                                      : "bg-emerald-500/20 text-emerald-300",
                                  )}
                                >
                                  -{tier.discountPct}%
                                </span>
                              </div>
                              <div className="mt-1 flex items-baseline gap-1.5 font-mono">
                                <span className="text-[10px] text-slate-500 line-through">
                                  {pricing.originalTotal.toLocaleString("es-ES")}
                                </span>
                                <span className="text-xs font-bold text-white">
                                  {pricing.finalTotal.toLocaleString("es-ES")} GC
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </TacticalPanelContent>
              </TacticalPanel>
            );
          })}
        </div>
      </div>

      {/* Twitch Community Perks Guide */}
      <section className="rounded-xl border border-purple-500/25 bg-graphite-900/75 p-6">
        <div className="flex items-center gap-2">
          <Tv className="h-4 w-4 text-purple-400" />
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Cómo conseguir packs gratis en el canal de @gutaardo16_
          </h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              1. Pack de Bienvenida
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Al entrar por primera vez recibes <strong>500 GutoCredits</strong> +{" "}
              <strong>1 Pack Normal Gratis</strong> listo para abrir.
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-crimson-300">
              2. Cada 10 Minutos (!pack)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Reclama <strong>1 pack de 5 cartas gratis cada 10 min</strong> desde aquí o usando{" "}
              <code className="text-white">!pack</code> en el chat de Twitch.
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              3. Ver el Directo
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Por cada <strong>30 minutos viendo el stream</strong> de{" "}
              <strong>@gutaardo16_</strong> ganas automáticamente <strong>+25 GutoCredits</strong>{" "}
              para canjear por packs.
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-purple-300">
              4. Agradecimiento por Suscripción
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Como detalle gratuito de agradecimiento al apoyar el canal de{" "}
              <strong>@gutaardo16_</strong>, recibes <strong>1 sobre gratis a elegir</strong>{" "}
              (todas las cartas siguen siendo 100% conseguibles gratis).
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
              5. Detalle por Apoyo en Directo
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Como agradecimiento adicional al apoyar el directo (cada{" "}
              <strong>5 subs regaladas</strong> o <strong>500 Bits</strong>), recibes{" "}
              <strong>2 packs gratis a elegir</strong> (sin contenido exclusivo de pago).
            </p>
          </div>
        </div>
      </section>

      {/* Fullscreen Animated Pack Opening Experience */}
      {/* Live Pack Opening Progress Overlay */}
      {isOpeningInFlight ? <OpeningProgressOverlay /> : null}

      {activeOpening ? (
        <PackOpeningStage
          opening={activeOpening}
          onClose={() => {
            const openedPacksDelta = Math.max(1, Math.round(activeOpening.items.length / 5));
            setActiveOpening(null);
            try {
              const prev = Number.parseInt(window.sessionStorage.getItem(SESSION_OPENS_KEY) ?? "0", 10) || 0;
              const next = prev + openedPacksDelta;
              window.sessionStorage.setItem(SESSION_OPENS_KEY, String(next));

              // After 4+ packs in one session (and at least 3 packs since last warning),
              // randomly trigger the invasive "take a break" intervention (~30% chance)
              if (
                next >= 4 &&
                next - lastBreakWarningAtRef.current >= 3 &&
                Math.random() < 0.3
              ) {
                lastBreakWarningAtRef.current = next;
                setBreakWarning({
                  packsOpened: next,
                  variantIndex: Math.floor(Math.random() * BREAK_WARNING_VARIANTS.length),
                });
              }
            } catch {
              // Ignore sessionStorage errors
            }
          }}
          onBalanceUpdated={(newBalance) => {
            setWalletOverride({
              baseBalance: initialWallet.balance,
              wallet: { ...wallet, balance: newBalance },
            });
            router.refresh();
          }}
        />
      ) : null}

      {breakWarning ? (
        <TakeABreakOverlay
          packsOpened={breakWarning.packsOpened}
          variantIndex={breakWarning.variantIndex}
          onDismiss={() => setBreakWarning(null)}
        />
      ) : null}
    </div>
  );
}
