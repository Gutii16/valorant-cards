"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Gift, PackageOpen, Sparkles } from "lucide-react";
import type {
  ObsOverlayEvent,
  ObsOverlayPullEvent,
  ObsOverlayRewardEvent,
  ObsOverlayTwitchPackEvent,
} from "@/app/api/v1/overlay/events/route";
import { CardArtwork } from "@/components/cards/card-artwork";
import { playLegendaryRewardSound } from "@/lib/audio/legendary-sound";
import { cn } from "@/lib/utils";

const TEST_LEGENDARY_EVENT: ObsOverlayPullEvent = {
  kind: "card_pull",
  id: "test-legendary",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  packName: "Pack Táctico Básico (!pack)",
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
  collectorDisplayName: "GutaViewer",
  collectorUsername: "gutaviewer",
  packName: "Pack Protocolo Especial",
  source: "TWITCH_VOUCHER",
  wasNewDiscovery: true,
  card: {
    code: "VAL-SKN-084",
    name: "Kuronami no Yaiba",
    categoryCode: "WEAPON_SKINS",
    categoryName: "Skins de Armas",
    rarityCode: "EPIC",
    rarityName: "Épica",
    rarityColorHex: "#A855F7",
    frontImageUrl:
      "https://media.valorant-api.com/weaponskinchromas/31a9b6a5-4c0b-f7bc-f2a6-a8b5eeffb898/fullrender.png",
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

const TEST_TWITCH_PACK_EVENT: ObsOverlayTwitchPackEvent = {
  kind: "twitch_pack_open",
  id: "test-pack",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "GutaViewer",
  collectorUsername: "gutaviewer",
  packName: "Pack Táctico Básico",
  cards: [
    {
      id: "tp-1",
      code: "VAL-AGT-013",
      name: "Jett",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "RARE",
      rarityName: "Rara",
      rarityColorHex: "#38BDF8",
      frontImageUrl:
        "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
      wasNewDiscovery: true,
    },
    {
      id: "tp-2",
      code: "VAL-SKN-084",
      name: "Kuronami no Yaiba",
      categoryCode: "WEAPON_SKINS",
      categoryName: "Skins",
      rarityCode: "EPIC",
      rarityName: "Épica",
      rarityColorHex: "#A855F7",
      frontImageUrl:
        "https://media.valorant-api.com/weaponskinchromas/31a9b6a5-4c0b-f7bc-f2a6-a8b5eeffb898/fullrender.png",
      wasNewDiscovery: true,
    },
    {
      id: "tp-3",
      code: "VAL-AGT-001",
      name: "Omen",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "UNCOMMON",
      rarityName: "Poco Común",
      rarityColorHex: "#22C55E",
      frontImageUrl:
        "https://media.valorant-api.com/agents/8e253930-4c05-31dd-1b6c-968525494517/fullportrait.png",
      wasNewDiscovery: false,
    },
  ],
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

function playOverlayChime(kind: "epic" | "reward" | "pack") {
  try {
    const ctx = getOverlayAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const notes =
      kind === "reward"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : kind === "epic"
          ? [440, 554.37, 659.25, 880]
          : [392.0, 523.25, 659.25];
    const peakGain = kind === "pack" ? 0.11 : 0.16;
    const now = ctx.currentTime + 0.02;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "reward" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.5);
    });
  } catch {
    // Autoplay audio may be blocked outside OBS CEF — fail silently
  }
}

function playAlertSound(event: ObsOverlayEvent) {
  if (event.kind === "card_pull") {
    if (event.card.rarityCode === "LEGENDARY") {
      playLegendaryRewardSound();
    } else {
      playOverlayChime("epic");
    }
    return;
  }
  if (event.kind === "twitch_pack_open") {
    playOverlayChime("pack");
    return;
  }
  playOverlayChime("reward");
}

export function ObsOverlayClient({
  token,
  muted,
  testMode,
}: {
  token: string;
  muted: boolean;
  testMode: "legendary" | "epic" | "reward" | "pack" | null;
}) {
  const [queue, setQueue] = React.useState<ObsOverlayEvent[]>(() =>
    testMode === "legendary"
      ? [TEST_LEGENDARY_EVENT]
      : testMode === "epic"
        ? [TEST_EPIC_EVENT]
        : testMode === "reward"
          ? [TEST_REWARD_EVENT]
          : testMode === "pack"
            ? [TEST_TWITCH_PACK_EVENT]
            : [],
  );
  const [active, setActive] = React.useState<ObsOverlayEvent | null>(null);
  const seenIdsRef = React.useRef<Set<string>>(new Set());
  const initializedRef = React.useRef(false);

  // Poll /api/v1/overlay/events every 2.5 seconds using server lookback + client ID deduplication
  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function poll() {
      try {
        const url = `/api/v1/overlay/events?token=${encodeURIComponent(token)}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;

        const json = (await res.json()) as {
          data?: { serverTime: string; events: ObsOverlayEvent[] };
        };
        if (!json.data || cancelled) return;

        // First poll seeds seenIds without replaying old events from before OBS opened
        if (!initializedRef.current) {
          initializedRef.current = true;
          for (const ev of json.data.events) {
            seenIdsRef.current.add(ev.id);
          }
          return;
        }

        const fresh: ObsOverlayEvent[] = [];
        for (const ev of json.data.events) {
          if (!seenIdsRef.current.has(ev.id)) {
            seenIdsRef.current.add(ev.id);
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

    // Immediate seed poll on mount so live events right after OBS loads are caught
    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [token]);

  // Dequeue alerts one at a time
  React.useEffect(() => {
    if (active || queue.length === 0) return;

    const nextItem = queue[0]!;
    const startTimer = window.setTimeout(() => {
      setActive(nextItem);
      setQueue((prev) => prev.slice(1));
      if (!muted) {
        playAlertSound(nextItem);
      }
    }, 80);

    return () => window.clearTimeout(startTimer);
  }, [active, queue, muted]);

  React.useEffect(() => {
    if (!active) return;
    const durationMs = active.kind === "twitch_pack_open" ? 7000 : 6500;
    const hideTimer = window.setTimeout(() => {
      setActive(null);
    }, durationMs);
    return () => window.clearTimeout(hideTimer);
  }, [active]);

  const isLegendary = active?.kind === "card_pull" && active.card.rarityCode === "LEGENDARY";

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent p-6">
      <AnimatePresence>
        {active && active.kind === "card_pull" ? (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 40, scale: 0.82 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className={cn(
              "relative flex w-[460px] flex-col items-center gap-4 rounded-2xl border-2 bg-obsidian/92 p-6 text-center backdrop-blur-xl",
              isLegendary
                ? "border-crimson-500 shadow-[0_0_90px_rgba(255,46,76,0.65)]"
                : "border-purple-500 shadow-[0_0_70px_rgba(168,85,247,0.55)]",
            )}
          >
            {/* Top Banner */}
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-black uppercase tracking-[0.22em]",
                isLegendary
                  ? "border-amber-400/70 bg-crimson-600/30 text-amber-200"
                  : "border-purple-400/70 bg-purple-600/30 text-purple-200",
              )}
            >
              {isLegendary ? (
                <Crown className="h-4 w-4 text-amber-300" />
              ) : (
                <Sparkles className="h-4 w-4 text-purple-300" />
              )}
              {isLegendary ? "¡CARTA LEGENDARIA!" : "¡CARTA ÉPICA!"}
            </div>

            {/* Collector Header */}
            <p className="font-display text-lg font-bold uppercase tracking-wider text-white">
              <span className="text-crimson-400">@{active.collectorDisplayName}</span> ha sacado
            </p>

            {/* Card HD Artwork Stage */}
            <div
              className={cn(
                "relative flex h-64 w-48 items-center justify-center overflow-hidden rounded-xl border-2 bg-graphite-950 shadow-2xl",
                isLegendary ? "border-amber-400/80" : "border-purple-400/80",
              )}
            >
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
                gutacrew.valorantcards.com · @gutaardo16_
              </p>
            </div>
          </motion.div>
        ) : active && active.kind === "twitch_pack_open" ? (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 36, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="relative flex w-full max-w-[760px] flex-col items-center gap-3.5 rounded-2xl border-2 border-crimson-500/60 bg-obsidian/92 p-5 text-center shadow-[0_0_65px_rgba(255,46,76,0.35)] backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 rounded-full border border-crimson-400/60 bg-crimson-500/20 px-3.5 py-1 text-[11px] font-black uppercase tracking-[0.22em] text-crimson-200">
              <PackageOpen className="h-3.5 w-3.5 text-crimson-300" />
              !PACK EN TWITCH
            </div>

            <p className="font-display text-base font-bold uppercase tracking-wider text-white">
              <span className="text-crimson-400">@{active.collectorDisplayName}</span> ha abierto{" "}
              <span className="text-slate-200">{active.packName}</span>
            </p>

            <div className="flex flex-wrap items-stretch justify-center gap-2.5">
              {active.cards.slice(0, 5).map((card) => (
                <div
                  key={card.id}
                  className="relative flex w-[124px] flex-col items-center overflow-hidden rounded-xl border-2 bg-graphite-950 p-2 shadow-xl"
                  style={{ borderColor: card.rarityColorHex }}
                >
                  <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-lg bg-obsidian/80">
                    <CardArtwork
                      src={card.frontImageUrl}
                      alt={card.name}
                      categoryCode={card.categoryCode}
                      rarityColorHex={card.rarityColorHex}
                      sizes="112px"
                      variant="overlay"
                    />
                    {card.wasNewDiscovery ? (
                      <span className="absolute top-1 right-1 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[8px] font-black uppercase text-obsidian">
                        NUEVA
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 line-clamp-1 font-display text-[11px] font-bold text-white">
                    {card.name}
                  </p>
                  <p
                    className="text-[9px] font-bold uppercase tracking-wider"
                    style={{ color: card.rarityColorHex }}
                  >
                    {card.rarityName}
                  </p>
                </div>
              ))}
            </div>

            <p className="font-mono text-[10px] text-slate-400">
              gutacrew.valorantcards.com · Usa !pack cada 10 min
            </p>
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
              Canjéalos ya → <span className="text-crimson-300">gutacrew.valorantcards.com</span>
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
