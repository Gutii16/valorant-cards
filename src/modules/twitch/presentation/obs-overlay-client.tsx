"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Gift, Sparkles } from "lucide-react";
import type {
  ObsOverlayEvent,
  ObsOverlayPullEvent,
  ObsOverlayRewardEvent,
} from "@/app/api/v1/overlay/events/route";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  playEpicRewardSound,
  playLegendaryRewardSound,
} from "@/lib/audio/legendary-sound";
import { cn } from "@/lib/utils";

const TEST_LEGENDARY_EVENT: ObsOverlayPullEvent = {
  kind: "card_pull",
  id: "test-legendary",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  packName: "Pack Táctico Básico",
  source: "FREE_COOLDOWN",
  wasNewDiscovery: true,
  card: {
    code: "VAL-AGT-013",
    name: "Jett",
    categoryCode: "AGENTS",
    categoryName: "Agentes",
    rarityCode: "LEGENDARY",
    rarityName: "Legendaria",
    rarityColorHex: "#FF2E4C",
    frontImageUrl:
      "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
  },
};

const TEST_EPIC_EVENT: ObsOverlayPullEvent = {
  kind: "card_pull",
  id: "test-epic",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  packName: "Pack División Platino",
  source: "TWITCH_COMMAND",
  wasNewDiscovery: true,
  card: {
    code: "VAL-AGT-010",
    name: "Reyna",
    categoryCode: "AGENTS",
    categoryName: "Agentes",
    rarityCode: "EPIC",
    rarityName: "Épica",
    rarityColorHex: "#A855F7",
    frontImageUrl:
      "https://media.valorant-api.com/agents/a3bfb853-43b2-7238-a4f1-ad90e9e46bcc/fullportrait.png",
  },
};

const TEST_REWARD_EVENT: ObsOverlayRewardEvent = {
  kind: "twitch_reward",
  id: "test-reward",
  createdAt: new Date().toISOString(),
  collectorDisplayName: "GutaSupporter",
  collectorUsername: "gutasupporter",
  source: "TWITCH_SUB",
  packsCount: 2,
  label: "Recompensa 5+ Subs Regaladas (GutaCrew, Legendario o Supremo)",
  isElite: true,
};

let sharedOverlayAudioCtx: AudioContext | null = null;

function getOverlayAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedOverlayAudioCtx || sharedOverlayAudioCtx.state === "closed") {
    sharedOverlayAudioCtx = new AudioCtx();
  }
  return sharedOverlayAudioCtx;
}

function playRewardChime(volume: number) {
  try {
    const ctx = getOverlayAudioContext();
    if (!ctx) return;

    const schedule = () => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      const peakGain = Math.max(0.08, Math.min(0.65, volume * 0.55));
      const now = ctx.currentTime + 0.02;

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.0001, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(peakGain, now + i * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.5);
      });
    };

    if (ctx.state === "suspended") {
      void ctx.resume().then(schedule).catch(() => undefined);
    } else {
      schedule();
    }
  } catch {
    // Autoplay audio may be blocked outside OBS CEF — fail silently
  }
}

function playAlertSound(event: ObsOverlayEvent, volume: number) {
  if (event.kind === "card_pull") {
    if (event.card.rarityCode === "EPIC") {
      playEpicRewardSound({ volume: Math.min(0.85, volume * 0.85), ignoreMutePreference: true });
      return;
    }
    // Always play loud, broadcast-ready fanfare in OBS, ignoring web-only mute preference
    playLegendaryRewardSound({ volume, ignoreMutePreference: true });
    return;
  }
  if (event.kind === "twitch_reward") {
    playRewardChime(volume);
  }
}

function getTestEvent(testMode: "epic" | "legendary" | "reward" | null, runIndex = 1) {
  if (testMode === "legendary") {
    return { ...TEST_LEGENDARY_EVENT, id: `test-legendary-${runIndex}` };
  }
  if (testMode === "epic") {
    return { ...TEST_EPIC_EVENT, id: `test-epic-${runIndex}` };
  }
  if (testMode === "reward") {
    return { ...TEST_REWARD_EVENT, id: `test-reward-${runIndex}` };
  }
  return null;
}

const OBS_PACK_BUSY_KEY = "vc_obs_pack_busy_until";
const OBS_PACKS_ALIVE_KEY = "vc_obs_packs_alive";
const OBS_SYNC_CHANNEL = "vc_obs_sync";
const PACK_SYNC_GRACE_MS = 5_500;
const PACK_FALLBACK_NO_SPOILER_MS = 17_500;

function getPackOverlayBusyUntil(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(OBS_PACK_BUSY_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function isPacksOverlayAlive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(OBS_PACKS_ALIVE_KEY);
    const ts = raw ? Number(raw) : 0;
    return Number.isFinite(ts) && ts > 0 && Date.now() - ts < 12_000;
  } catch {
    return false;
  }
}

export function ObsOverlayClient({
  token,
  muted,
  testMode,
  channel = "all",
  loop = false,
  volume = 0.72,
}: {
  token: string;
  muted: boolean;
  testMode: "epic" | "legendary" | "reward" | null;
  channel?: "all" | "pulls";
  loop?: boolean;
  volume?: number;
}) {
  const [queue, setQueue] = React.useState<ObsOverlayEvent[]>(() => {
    const initial = getTestEvent(testMode, 1);
    return initial ? [initial] : [];
  });
  const [active, setActive] = React.useState<ObsOverlayEvent | null>(null);
  const [pullFlipped, setPullFlipped] = React.useState(false);
  const [packBusyTick, setPackBusyTick] = React.useState(0);
  const [fitScale, setFitScale] = React.useState(1);
  const seenIdsRef = React.useRef<Set<string>>(new Set());
  const receivedAtRef = React.useRef<Map<string, number>>(new Map());
  const initializedRef = React.useRef(false);
  const testRunRef = React.useRef(1);

  // Auto-fit scale so the legendary card alert never clips in smaller OBS Browser Sources
  React.useEffect(() => {
    function updateScale() {
      const sw = window.innerWidth / 480;
      const sh = window.innerHeight / 500;
      setFitScale(Math.min(1, Math.max(0.5, Math.min(sw, sh))));
    }
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  // Listen to /overlay/packs finish notifications so pull alerts play right after pack ends
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === OBS_PACK_BUSY_KEY) setPackBusyTick((n) => n + 1);
    };
    window.addEventListener("storage", onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel(OBS_SYNC_CHANNEL);
        bc.onmessage = () => setPackBusyTick((n) => n + 1);
      } catch {
        bc = null;
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      bc?.close();
    };
  }, []);

  // Poll /api/v1/overlay/events every 2.5 seconds using server lookback + client ID deduplication
  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function poll() {
      try {
        const channelQuery = channel === "pulls" ? "&channel=pulls" : "";
        const url = `/api/v1/overlay/events?token=${encodeURIComponent(token)}${channelQuery}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;

        const json = (await res.json()) as {
          data?: { serverTime: string; enabled?: boolean; events: ObsOverlayEvent[] };
        };
        if (!json.data || cancelled) return;

        if (json.data.enabled === false) {
          initializedRef.current = false;
          if (!testMode) {
            setQueue([]);
            setActive(null);
          }
          return;
        }

        // First poll seeds seenIds without replaying old events from before OBS opened
        if (!initializedRef.current) {
          initializedRef.current = true;
          for (const ev of json.data.events) {
            seenIdsRef.current.add(ev.id);
          }
          return;
        }

        const fresh: ObsOverlayEvent[] = [];
        const receivedNow = Date.now();
        for (const ev of json.data.events) {
          if (ev.kind === "pack_opening") continue;
          // Show EPIC and LEGENDARY cards in the card alert overlay (always after /overlay/packs finishes)
          if (
            ev.kind === "card_pull" &&
            ev.card.rarityCode !== "LEGENDARY" &&
            ev.card.rarityCode !== "EPIC"
          ) {
            continue;
          }
          if (!seenIdsRef.current.has(ev.id)) {
            seenIdsRef.current.add(ev.id);
            receivedAtRef.current.set(ev.id, receivedNow);
            fresh.push(ev);
          }
        }
        // Keep seenIds bounded in long streams
        if (seenIdsRef.current.size > 500) {
          const recent = Array.from(seenIdsRef.current).slice(-250);
          seenIdsRef.current = new Set(recent);
        }

        if (fresh.length > 0) {
          setQueue((prev) => [...prev, ...fresh]);
        }
      } catch {
        // Ignore transient network hiccups in OBS
      }
    }

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 3500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [token, channel, testMode]);

  // Dequeue alerts one at a time — wait for /overlay/packs to finish before showing card_pull alerts
  React.useEffect(() => {
    if (active || queue.length === 0) return;

    const nextItem = queue[0]!;
    const isLiveCardPull =
      nextItem.kind === "card_pull" && !testMode && nextItem.source !== "ADMIN_TEST";

    const busyUntil = isLiveCardPull ? getPackOverlayBusyUntil() : 0;
    const now = Date.now();
    // Always let /overlay/packs finish before showing Epic/Legendary card alerts (no spoilers!):
    // 1) If /overlay/packs is currently playing (busyUntil > now), wait until it ends + 450ms.
    // 2) If /overlay/packs is alive in this OBS session, wait a 5.5s grace window from local receipt
    //    time (immune to PC/server clock skew) so /overlay/packs claims the lock on its next poll.
    // 3) Fallback if /overlay/packs is in an isolated browser context: wait 14.5s so pack finishes first.
    let delayMs = 80;
    if (isLiveCardPull) {
      if (busyUntil > now) {
        delayMs = Math.min(30_000, busyUntil - now + 450);
      } else {
        const receivedMs = receivedAtRef.current.get(nextItem.id) ?? now;
        const elapsedMs = Math.max(0, now - receivedMs);
        const minWaitMs = isPacksOverlayAlive() ? PACK_SYNC_GRACE_MS : PACK_FALLBACK_NO_SPOILER_MS;
        if (elapsedMs < minWaitMs) {
          delayMs = minWaitMs - elapsedMs;
        }
      }
    }

    const startTimer = window.setTimeout(() => {
      // Re-check right before showing in case /overlay/packs started during the grace window
      if (isLiveCardPull && getPackOverlayBusyUntil() > Date.now()) {
        setPackBusyTick((n) => n + 1);
        return;
      }
      receivedAtRef.current.delete(nextItem.id);
      setPullFlipped(nextItem.kind !== "card_pull");
      setActive(nextItem);
      setQueue((prev) => prev.slice(1));
      if (!muted && nextItem.kind !== "card_pull") {
        playAlertSound(nextItem, volume);
      }
    }, delayMs);

    return () => window.clearTimeout(startTimer);
  }, [active, queue, muted, volume, testMode, packBusyTick]);

  React.useEffect(() => {
    if (!active) return;

    const timers: number[] = [];
    if (active.kind === "card_pull") {
      const flipDelayMs = active.card.rarityCode === "EPIC" ? 1050 : 1350;
      const flipTimer = window.setTimeout(() => {
        setPullFlipped(true);
        if (!muted) {
          playAlertSound(active, volume);
        }
      }, flipDelayMs);
      timers.push(flipTimer);
    }

    const durationMs =
      active.kind === "card_pull"
        ? active.card.rarityCode === "EPIC"
          ? 7000
          : 8200
        : 6500;
    const hideTimer = window.setTimeout(() => {
      setActive(null);
      setPullFlipped(false);
      if (testMode && loop) {
        testRunRef.current += 1;
        const repeated = getTestEvent(testMode, testRunRef.current);
        if (repeated) {
          setQueue((prev) => (prev.length === 0 ? [repeated] : prev));
        }
      }
    }, durationMs);
    timers.push(hideTimer);

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [active, testMode, loop, muted, volume]);

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent p-3">
      <div
        style={{
          transform: fitScale < 1 ? `scale(${fitScale})` : undefined,
          transformOrigin: "center center",
        }}
      >
      <AnimatePresence>
        {active && active.kind === "card_pull" ? (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 30, scale: 0.86 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className={cn(
              "relative flex w-[430px] max-w-full flex-col items-center gap-3 rounded-3xl border bg-obsidian/92 p-5 text-center backdrop-blur-xl transition-colors duration-500",
              active.card.rarityCode === "EPIC"
                ? "border-purple-400/55 shadow-[0_0_18px_rgba(168,85,247,0.28),0_8px_22px_rgba(0,0,0,0.55)]"
                : "border-crimson-500/55 shadow-[0_0_18px_rgba(255,46,76,0.3),0_8px_22px_rgba(0,0,0,0.55)]",
            )}
          >
            {/* Top Banner */}
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-black uppercase tracking-[0.22em]",
                active.card.rarityCode === "EPIC"
                  ? "border-fuchsia-400/65 bg-purple-600/30 text-purple-100"
                  : "border-amber-400/65 bg-crimson-600/30 text-amber-200",
              )}
            >
              {active.card.rarityCode === "EPIC" ? (
                <>
                  <Sparkles className="h-4 w-4 text-fuchsia-300" />
                  ¡CARTA ÉPICA!
                </>
              ) : (
                <>
                  <Crown className="h-4 w-4 text-amber-300" />
                  ¡CARTA LEGENDARIA!
                </>
              )}
            </div>

            {/* Collector Header */}
            <p className="font-display text-lg font-bold uppercase tracking-wider text-white">
              <span
                className={
                  active.card.rarityCode === "EPIC" ? "text-purple-300" : "text-crimson-400"
                }
              >
                @{active.collectorDisplayName}
              </span>{" "}
              ha sacado
            </p>

            {/* Card HD Artwork Stage: Neutral GT Back -> 3D Flip Reveal */}
            <div className="card-stage-3d relative h-56 w-44">
              {!pullFlipped ? (
                <motion.div
                  key={`${active.id}-back`}
                  animate={{
                    x: [0, -4, 4, -5, 5, -3, 3, 0],
                    scale: [1, 1.02, 1.05],
                  }}
                  transition={{
                    duration: active.card.rarityCode === "LEGENDARY" ? 1.3 : 1.0,
                    ease: "easeInOut",
                  }}
                  className={cn(
                    "card-gpu relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 p-4",
                    active.card.rarityCode === "LEGENDARY"
                      ? "border-amber-400 bg-gradient-to-br from-[#3d0a18] via-[#210710] to-[#120409] shadow-[0_0_24px_rgba(255,46,76,0.55)]"
                      : "border-purple-400 bg-gradient-to-br from-[#2d1248] via-[#1a0b2e] to-[#0e061a] shadow-[0_0_22px_rgba(168,85,247,0.5)]",
                  )}
                >
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-0 animate-pulse",
                      active.card.rarityCode === "LEGENDARY"
                        ? "bg-[radial-gradient(circle_at_50%_40%,rgba(255,46,76,0.5),rgba(251,191,36,0.2)_50%,transparent_75%)]"
                        : "bg-[radial-gradient(circle_at_50%_40%,rgba(168,85,247,0.48),transparent_72%)]",
                    )}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.035)_0px,rgba(255,255,255,0.035)_2px,transparent_2px,transparent_12px)]" />
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-2.5 rounded-lg border",
                      active.card.rarityCode === "LEGENDARY"
                        ? "border-amber-400/55"
                        : "border-purple-400/50",
                    )}
                  />
                  <div
                    className={cn(
                      "relative z-10 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 bg-black",
                      active.card.rarityCode === "LEGENDARY"
                        ? "border-amber-400 shadow-[0_0_24px_rgba(255,46,76,0.65)]"
                        : "border-purple-400 shadow-[0_0_22px_rgba(168,85,247,0.6)]",
                    )}
                  >
                    <Image
                      src="/logo.png"
                      alt="GutaCrew Cards"
                      width={96}
                      height={96}
                      className="h-full w-full scale-105 object-cover"
                    />
                  </div>
                  <span
                    className={cn(
                      "relative z-10 animate-pulse font-display text-[11px] font-black uppercase tracking-[0.2em]",
                      active.card.rarityCode === "LEGENDARY"
                        ? "text-amber-300"
                        : "text-fuchsia-300",
                    )}
                  >
                    {active.card.rarityCode === "LEGENDARY" ? "¡LEGENDARIA!" : "¡ÉPICA!"}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key={`${active.id}-front`}
                  initial={{ rotateY: 85, opacity: 0.45, scale: 0.92 }}
                  animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 280, damping: 22 }}
                  className={cn(
                    "card-gpu holo-sheen relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border-2 bg-graphite-950 shadow-2xl",
                    active.card.rarityCode === "EPIC"
                      ? "border-purple-400/85 shadow-[0_0_20px_rgba(168,85,247,0.35)]"
                      : "border-amber-400/85 shadow-[0_0_20px_rgba(255,46,76,0.38)]",
                  )}
                >
                  <motion.div
                    initial={{ opacity: 0.9, scale: 0.6 }}
                    animate={{ opacity: 0, scale: 1.5 }}
                    transition={{ duration: 0.85, ease: "easeOut" }}
                    className={cn(
                      "pointer-events-none absolute inset-0 z-20 rounded-xl border-2",
                      active.card.rarityCode === "LEGENDARY"
                        ? "border-amber-300 bg-amber-400/25"
                        : "border-fuchsia-300 bg-purple-400/20",
                    )}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 opacity-35"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${active.card.rarityColorHex}, transparent 70%)`,
                    }}
                  />
                  <CardArtwork
                    src={active.card.frontImageUrl}
                    alt={active.card.name}
                    categoryCode={active.card.categoryCode}
                    rarityColorHex={active.card.rarityColorHex}
                    sizes="192px"
                    variant="overlay"
                  />
                  {active.wasNewDiscovery ? (
                    <span className="absolute top-2 right-2 rounded bg-emerald-500/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-obsidian">
                      ¡NUEVA!
                    </span>
                  ) : null}
                </motion.div>
              )}
            </div>

            {/* Card Name & Community Tag */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                {active.card.categoryName} · {active.card.rarityName}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black uppercase tracking-wide text-white">
                {active.card.name}
              </h2>
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                cards.gutacrew.com · @gutaardo16_
              </p>
            </div>
          </motion.div>
        ) : active && active.kind === "twitch_reward" ? (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 40, scale: 0.82 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className={cn(
              "relative flex w-[480px] flex-col items-center gap-4 rounded-2xl border-2 bg-obsidian/92 p-7 text-center backdrop-blur-xl",
              active.isElite
                ? "border-amber-400 shadow-[0_0_90px_rgba(251,191,36,0.5)]"
                : "border-purple-400 shadow-[0_0_70px_rgba(168,85,247,0.5)]",
            )}
          >
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-black uppercase tracking-[0.22em]",
                active.isElite
                  ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                  : "border-purple-400/70 bg-purple-500/20 text-purple-200",
              )}
            >
              <Gift className="h-4 w-4" />
              {active.isElite ? "¡PACKS ÉLITE DESBLOQUEADOS!" : "¡PACK GRATIS DE SUSCRIPCIÓN!"}
            </div>

            <p className="font-display text-xl font-black uppercase tracking-wider text-white">
              ¡Enhorabuena <span className="text-crimson-400">@{active.collectorDisplayName}</span>!
            </p>

            <div className="rounded-xl border border-white/15 bg-graphite-900/90 px-5 py-4">
              <p className="font-display text-3xl font-black text-amber-300">
                +{active.packsCount} {active.packsCount === 1 ? "PACK GRATIS" : "PACKS GRATIS"}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-slate-300">
                {active.isElite
                  ? "A elegir: GutaCrew · Legendario · Supremo"
                  : "A elegir: Básico · Premium · Especial"}
              </p>
            </div>

            <p className="font-mono text-xs text-slate-300">
              Canjéalos ya → <span className="text-crimson-300">cards.gutacrew.com</span>
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
      </div>
    </div>
  );
}
