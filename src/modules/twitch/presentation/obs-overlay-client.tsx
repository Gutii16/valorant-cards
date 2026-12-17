"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Sparkles } from "lucide-react";
import type { ObsOverlayPullEvent } from "@/app/api/v1/overlay/events/route";
import { cn } from "@/lib/utils";

const TEST_LEGENDARY_EVENT: ObsOverlayPullEvent = {
  id: "test-legendary",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  packName: "Sobre Táctico Básico (!pack)",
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
  id: "test-epic",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "GutaViewer",
  collectorUsername: "gutaviewer",
  packName: "Sobre Protocolo Especial",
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

function playRevealChime(isLegendary: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isLegendary ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isLegendary ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.08 + 0.02);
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

export function ObsOverlayClient({
  token,
  muted,
  testMode,
}: {
  token: string;
  muted: boolean;
  testMode: "legendary" | "epic" | null;
}) {
  const [queue, setQueue] = React.useState<ObsOverlayPullEvent[]>(() =>
    testMode === "legendary"
      ? [TEST_LEGENDARY_EVENT]
      : testMode === "epic"
        ? [TEST_EPIC_EVENT]
        : [],
  );
  const [active, setActive] = React.useState<ObsOverlayPullEvent | null>(null);
  const seenIdsRef = React.useRef<Set<string>>(new Set());
  const cursorRef = React.useRef<string>(new Date().toISOString());

  // Poll /api/v1/overlay/events every 2.5 seconds
  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function poll() {
      try {
        const url = `/api/v1/overlay/events?token=${encodeURIComponent(token)}&since=${encodeURIComponent(cursorRef.current)}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;

        const json = (await res.json()) as {
          data?: { serverTime: string; events: ObsOverlayPullEvent[] };
        };
        if (!json.data || cancelled) return;

        if (json.data.events.length > 0) {
          const fresh: ObsOverlayPullEvent[] = [];
          for (const ev of json.data.events) {
            if (!seenIdsRef.current.has(ev.id)) {
              seenIdsRef.current.add(ev.id);
              fresh.push(ev);
              cursorRef.current = ev.openedAt;
            }
          }
          if (fresh.length > 0) {
            setQueue((prev) => [...prev, ...fresh]);
          }
        } else {
          cursorRef.current = json.data.serverTime;
        }
      } catch {
        // Ignore transient network hiccups in OBS
      }
    }

    const timer = window.setInterval(() => {
      void poll();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [token]);

  // Dequeue alerts one at a time (6.5s display duration)
  React.useEffect(() => {
    if (active || queue.length === 0) return;

    const nextItem = queue[0]!;
    const startTimer = window.setTimeout(() => {
      setActive(nextItem);
      setQueue((prev) => prev.slice(1));
      if (!muted) {
        playRevealChime(nextItem.card.rarityCode === "LEGENDARY");
      }
    }, 80);

    return () => window.clearTimeout(startTimer);
  }, [active, queue, muted]);

  React.useEffect(() => {
    if (!active) return;
    const hideTimer = window.setTimeout(() => {
      setActive(null);
    }, 6500);
    return () => window.clearTimeout(hideTimer);
  }, [active]);

  const isLegendary = active?.card.rarityCode === "LEGENDARY";
  const isFullBleed =
    active?.card.categoryCode === "PLAYER_CARDS" ||
    active?.card.categoryCode === "MAPS" ||
    active?.card.categoryCode === "SPECIAL";

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent p-8">
      <AnimatePresence>
        {active ? (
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
              <Image
                src={active.card.frontImageUrl}
                alt={active.card.name}
                fill
                unoptimized={active.card.frontImageUrl.startsWith("https://media.valorant-api.com/")}
                sizes="192px"
                className={cn(
                  isFullBleed
                    ? active.card.categoryCode === "MAPS"
                      ? "object-cover object-center"
                      : "object-cover object-top"
                    : "object-contain p-3 drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]",
                )}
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
                valorantcards.com · @gutaardo16_
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
