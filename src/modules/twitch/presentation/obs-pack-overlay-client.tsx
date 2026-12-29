"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, PackageOpen, Sparkles } from "lucide-react";
import type {
  ObsOverlayPackCard,
  ObsOverlayPackEvent,
} from "@/app/api/v1/overlay/events/route";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  playEpicRewardSound,
  playGodPackCelebrationSound,
  playLegendaryRewardSound,
  playPackOpenSound,
  playRareRewardSound,
  playUncommonRewardSound,
} from "@/lib/audio/legendary-sound";
import { cn } from "@/lib/utils";

const PACK_ARTWORK_BY_CODE: Record<string, string> = {
  BASIC_PACK: "/packs/basic-pack.jpg",
  PREMIUM_PACK: "/packs/premium-pack.jpg",
  SPECIAL_PACK: "/packs/special-pack.jpg",
  LEGENDARY_PACK: "/packs/legendary-pack.jpg",
  RADIANT_PACK: "/packs/radiant-pack.jpg",
  EVENT_PACK: "/packs/event-pack.jpg",
};

const RARITY_ORDER: Record<string, number> = {
  LEGENDARY: 5,
  EPIC: 4,
  RARE: 3,
  UNCOMMON: 2,
  COMMON: 1,
};

const TEST_PACK_EVENT: ObsOverlayPackEvent = {
  kind: "pack_opening",
  id: "test-pack-opening",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  collectorAvatarUrl: null,
  packCode: "PREMIUM_PACK",
  packName: "Pack División Platino",
  packImageUrl: "/packs/premium-pack.jpg",
  source: "TWITCH_COMMAND",
  cards: [
    {
      itemId: "test-card-1",
      slotIndex: 0,
      wasNewDiscovery: false,
      code: "VAL-AGT-001",
      name: "Brimstone",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "COMMON",
      rarityName: "Común",
      rarityColorHex: "#94A3B8",
      frontImageUrl:
        "https://media.valorant-api.com/agents/9f0d8ba9-4140-b941-57d3-a7ad57c6b417/fullportrait.png",
    },
    {
      itemId: "test-card-2",
      slotIndex: 1,
      wasNewDiscovery: true,
      code: "VAL-AGT-002",
      name: "Phoenix",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "UNCOMMON",
      rarityName: "Poco Común",
      rarityColorHex: "#10B981",
      frontImageUrl:
        "https://media.valorant-api.com/agents/eb93336a-449b-9c1b-0a54-a891f7921d69/fullportrait.png",
    },
    {
      itemId: "test-card-3",
      slotIndex: 2,
      wasNewDiscovery: true,
      code: "VAL-AGT-003",
      name: "Sage",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "RARE",
      rarityName: "Rara",
      rarityColorHex: "#38BDF8",
      frontImageUrl:
        "https://media.valorant-api.com/agents/569fdd95-4d10-43ab-ca70-79becc718b46/fullportrait.png",
    },
    {
      itemId: "test-card-4",
      slotIndex: 3,
      wasNewDiscovery: true,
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
    {
      itemId: "test-card-5",
      slotIndex: 4,
      wasNewDiscovery: true,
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
  ],
};

const TEST_GOD_PACK_EVENT: ObsOverlayPackEvent = {
  kind: "pack_opening",
  id: "test-god-pack",
  openedAt: new Date().toISOString(),
  collectorDisplayName: "gutaardo16_",
  collectorUsername: "gutaardo16_",
  collectorAvatarUrl: null,
  packCode: "LEGENDARY_PACK",
  packName: "Pack Sangre Inmortal",
  packImageUrl: "/packs/legendary-pack.jpg",
  source: "TWITCH_COMMAND",
  cards: [
    {
      itemId: "test-god-1",
      slotIndex: 0,
      wasNewDiscovery: true,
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
    {
      itemId: "test-god-2",
      slotIndex: 1,
      wasNewDiscovery: true,
      code: "VAL-AGT-010",
      name: "Reyna",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "LEGENDARY",
      rarityName: "Legendaria",
      rarityColorHex: "#FF2E4C",
      frontImageUrl:
        "https://media.valorant-api.com/agents/a3bfb853-43b2-7238-a4f1-ad90e9e46bcc/fullportrait.png",
    },
    {
      itemId: "test-god-3",
      slotIndex: 2,
      wasNewDiscovery: true,
      code: "VAL-AGT-003",
      name: "Sage",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "LEGENDARY",
      rarityName: "Legendaria",
      rarityColorHex: "#FF2E4C",
      frontImageUrl:
        "https://media.valorant-api.com/agents/569fdd95-4d10-43ab-ca70-79becc718b46/fullportrait.png",
    },
    {
      itemId: "test-god-4",
      slotIndex: 3,
      wasNewDiscovery: true,
      code: "VAL-AGT-002",
      name: "Phoenix",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "LEGENDARY",
      rarityName: "Legendaria",
      rarityColorHex: "#FF2E4C",
      frontImageUrl:
        "https://media.valorant-api.com/agents/eb93336a-449b-9c1b-0a54-a891f7921d69/fullportrait.png",
    },
    {
      itemId: "test-god-5",
      slotIndex: 4,
      wasNewDiscovery: true,
      code: "VAL-AGT-001",
      name: "Brimstone",
      categoryCode: "AGENTS",
      categoryName: "Agentes",
      rarityCode: "LEGENDARY",
      rarityName: "Legendaria",
      rarityColorHex: "#FF2E4C",
      frontImageUrl:
        "https://media.valorant-api.com/agents/9f0d8ba9-4140-b941-57d3-a7ad57c6b417/fullportrait.png",
    },
  ],
};

function isGodPackEvent(ev: ObsOverlayPackEvent): boolean {
  return ev.cards.length >= 5 && ev.cards.every((c) => c.rarityCode === "LEGENDARY");
}

function getCardFrameClasses(rarityCode: string): string {
  switch (rarityCode) {
    case "LEGENDARY":
      return "border-amber-400/85 shadow-[0_0_18px_rgba(255,46,76,0.38)] ring-1 ring-crimson-500/55";
    case "EPIC":
      return "border-purple-400/85 shadow-[0_0_16px_rgba(168,85,247,0.35)] ring-1 ring-fuchsia-400/50";
    case "RARE":
      return "border-sky-400/75 shadow-[0_0_12px_rgba(56,189,248,0.25)]";
    case "UNCOMMON":
      return "border-emerald-400/70 shadow-[0_0_10px_rgba(16,185,129,0.2)]";
    default:
      return "border-slate-500/55 shadow-md";
  }
}

function getSourceLabel(source: string): string {
  switch (source) {
    case "TWITCH_COMMAND":
      return "Twitch !pack";
    case "FREE_COOLDOWN":
      return "Pack Gratis";
    case "VOUCHER":
    case "TWITCH_SUB":
    case "TWITCH_BITS":
      return "Recompensa";
    default:
      return "Tienda Web";
  }
}

const OBS_PACK_BUSY_KEY = "vc_obs_pack_busy_until";
const OBS_PACKS_ALIVE_KEY = "vc_obs_packs_alive";
const OBS_SYNC_CHANNEL = "vc_obs_sync";

function broadcastPackBusyUntil(busyUntilMs: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OBS_PACK_BUSY_KEY, String(busyUntilMs));
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(OBS_SYNC_CHANNEL);
      ch.postMessage({ type: "pack_busy", busyUntil: busyUntilMs });
      ch.close();
    }
  } catch {
    // Ignore storage/channel restrictions
  }
}

function broadcastPacksAlive(alive: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (alive) {
      window.localStorage.setItem(OBS_PACKS_ALIVE_KEY, String(Date.now()));
    } else {
      window.localStorage.removeItem(OBS_PACKS_ALIVE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

function getOverlayLayoutClasses(cardCount: number): {
  containerClass: string;
  topRowCount: number;
  cardWidthClass: string;
  cardHeightClass: string;
  cardArtHeight: string;
} {
  // Uniform compact 2-row broadcast container for 3, 4, 5, and 6 cards (fits cleanly inside 720x660 OBS source):
  // - 3 cards: 2 arriba + 1 abajo
  // - 4 cards: 2 arriba + 2 abajo
  // - 5 cards: 3 arriba + 2 abajo
  // - 6 cards: 3 arriba + 3 abajo
  const topRowCount = cardCount <= 4 ? 2 : 3;
  return {
    containerClass: "w-[590px] max-w-full",
    topRowCount,
    cardWidthClass: "w-[170px] shrink-0",
    cardHeightClass: "h-[188px]",
    cardArtHeight: "h-[112px]",
  };
}

interface CardRevealScheduleItem {
  chargeAtSec: number;
  revealAtSec: number;
  hasSuspense: boolean;
}

function computeCardRevealSchedule(
  cards: ObsOverlayPackCard[],
  isGodPack: boolean,
): CardRevealScheduleItem[] {
  const schedule: CardRevealScheduleItem[] = [];
  let cursor = 0.55;
  for (let i = 0; i < cards.length; i += 1) {
    const card = cards[i]!;
    const chargeAtSec = cursor;
    let suspenseSec = 0;
    if (!isGodPack) {
      if (card.rarityCode === "LEGENDARY") {
        suspenseSec = 1.3;
      } else if (card.rarityCode === "EPIC") {
        suspenseSec = 0.95;
      } else if (card.rarityCode === "RARE") {
        suspenseSec = 0.55;
      }
    }
    const revealAtSec = chargeAtSec + suspenseSec;
    schedule.push({
      chargeAtSec,
      revealAtSec,
      hasSuspense: suspenseSec > 0,
    });
    cursor = revealAtSec + 0.7;
  }
  return schedule;
}

function selectVisibleCards(cards: ObsOverlayPackCard[]): {
  visible: ObsOverlayPackCard[];
  hiddenCount: number;
} {
  if (cards.length <= 6) {
    return { visible: cards, hiddenCount: 0 };
  }
  const sorted = [...cards].sort((a, b) => {
    const diff = (RARITY_ORDER[b.rarityCode] ?? 0) - (RARITY_ORDER[a.rarityCode] ?? 0);
    if (diff !== 0) return diff;
    if (a.wasNewDiscovery !== b.wasNewDiscovery) return a.wasNewDiscovery ? -1 : 1;
    return a.slotIndex - b.slotIndex;
  });
  return {
    visible: sorted.slice(0, 6),
    hiddenCount: cards.length - 6,
  };
}

export function ObsPackOverlayClient({
  token,
  muted,
  testMode,
  loop = false,
  volume = 0.65,
}: {
  token: string;
  muted: boolean;
  testMode: "pack" | "godpack" | null;
  loop?: boolean;
  volume?: number;
}) {
  const [queue, setQueue] = React.useState<ObsOverlayPackEvent[]>(() =>
    testMode === "godpack"
      ? [TEST_GOD_PACK_EVENT]
      : testMode === "pack"
        ? [TEST_PACK_EVENT]
        : [],
  );
  const [active, setActive] = React.useState<ObsOverlayPackEvent | null>(null);
  const [phase, setPhase] = React.useState<"intro" | "reveal">("intro");
  const [cardStates, setCardStates] = React.useState<
    Record<string, "back" | "charging" | "revealed">
  >({});
  const [fitScale, setFitScale] = React.useState(1);
  const seenIdsRef = React.useRef<Set<string>>(new Set());
  const initializedRef = React.useRef(false);
  const testRunRef = React.useRef(1);
  const queueLengthRef = React.useRef(queue.length);

  // Auto-fit scale so the overlay never clips even if the OBS Browser Source is resized smaller
  React.useEffect(() => {
    function updateScale() {
      const sw = window.innerWidth / 640;
      const sh = window.innerHeight / 590;
      setFitScale(Math.min(1, Math.max(0.5, Math.min(sw, sh))));
    }
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  React.useEffect(() => {
    queueLengthRef.current = queue.length;
  }, [queue.length]);

  // Heartbeat so /overlay/pulls knows /overlay/packs is active in this OBS session
  React.useEffect(() => {
    broadcastPacksAlive(true);
    const hb = window.setInterval(() => broadcastPacksAlive(true), 4000);
    return () => {
      window.clearInterval(hb);
      broadcastPacksAlive(false);
    };
  }, []);

  // Poll /api/v1/overlay/events?channel=packs every 2.5s
  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function poll() {
      try {
        const url = `/api/v1/overlay/events?token=${encodeURIComponent(token)}&channel=packs`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;

        const json = (await res.json()) as {
          data?: { serverTime: string; enabled?: boolean; events: ObsOverlayPackEvent[] };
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

        if (!initializedRef.current) {
          initializedRef.current = true;
          for (const ev of json.data.events) {
            seenIdsRef.current.add(ev.id);
          }
          return;
        }

        const fresh: ObsOverlayPackEvent[] = [];
        for (const ev of json.data.events) {
          if (ev.kind === "pack_opening" && !seenIdsRef.current.has(ev.id)) {
            seenIdsRef.current.add(ev.id);
            fresh.push(ev);
          }
        }

        if (seenIdsRef.current.size > 500) {
          seenIdsRef.current = new Set(Array.from(seenIdsRef.current).slice(-250));
        }

        if (fresh.length > 0) {
          // Immediately claim busy lock before startTimer so /overlay/pulls never spoils the pack
          broadcastPackBusyUntil(Date.now() + 20_000);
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
  }, [token, testMode]);

  // Dequeue pack openings one by one
  React.useEffect(() => {
    if (active || queue.length === 0) return;

    const nextItem = queue[0]!;
    const startTimer = window.setTimeout(() => {
      setPhase("intro");
      setActive(nextItem);
      setQueue((prev) => prev.slice(1));
      if (!muted) {
        if (isGodPackEvent(nextItem)) {
          playGodPackCelebrationSound({
            volume: Math.min(1, Math.max(0.88, volume)),
            ignoreMutePreference: true,
          });
        } else {
          playPackOpenSound({ volume, ignoreMutePreference: true });
        }
      }
    }, 450);

    return () => window.clearTimeout(startTimer);
  }, [active, queue, muted, volume]);

  // Manage intro -> reveal -> hide lifecycle (slower, suspenseful pacing for OBS + stream)
  React.useEffect(() => {
    if (!active) return;
    setCardStates({});
    const godPack = isGodPackEvent(active);
    const { visible } = selectVisibleCards(active.cards);
    const schedule = computeCardRevealSchedule(visible, godPack);
    const lastCardRevealMs = Math.round((schedule[schedule.length - 1]?.revealAtSec ?? 3) * 1000);
    const introMs = godPack ? 2800 : 2400;
    const totalHideMs = Math.max(godPack ? 15500 : 12500, introMs + lastCardRevealMs + 5500);

    // Notify /overlay/pulls so Epic/Legendary card alerts wait until this pack finishes
    broadcastPackBusyUntil(Date.now() + totalHideMs + 500);

    const revealTimer = window.setTimeout(() => {
      setPhase("reveal");
    }, introMs);

    const hideTimer = window.setTimeout(() => {
      setActive(null);
      setCardStates({});
      // Keep busy lock if another pack is already queued right behind this one
      if (queueLengthRef.current > 0) {
        broadcastPackBusyUntil(Date.now() + 20_000);
      } else {
        broadcastPackBusyUntil(0);
      }
      if (testMode && loop) {
        testRunRef.current += 1;
        const baseEvent = testMode === "godpack" ? TEST_GOD_PACK_EVENT : TEST_PACK_EVENT;
        setQueue((prev) =>
          prev.length === 0
            ? [{ ...baseEvent, id: `${baseEvent.id}-${testRunRef.current}` }]
            : prev,
        );
      }
    }, totalHideMs);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(hideTimer);
    };
  }, [active, testMode, loop]);

  React.useEffect(() => {
    return () => {
      broadcastPackBusyUntil(0);
    };
  }, []);

  // Drive card-by-card neutral back -> suspense charging (Rare/Epic/Legendary) -> flip reveal + sound
  React.useEffect(() => {
    if (!active || phase !== "reveal") return;
    const godPack = isGodPackEvent(active);
    const { visible } = selectVisibleCards(active.cards);
    const schedule = computeCardRevealSchedule(visible, godPack);
    const timers: number[] = [];

    visible.forEach((card, idx) => {
      const slot = schedule[idx];
      if (!slot) return;

      if (slot.hasSuspense) {
        const chargeTimer = window.setTimeout(() => {
          setCardStates((prev) => ({ ...prev, [card.itemId]: "charging" }));
        }, Math.round(slot.chargeAtSec * 1000));
        timers.push(chargeTimer);
      }

      const revealTimer = window.setTimeout(() => {
        setCardStates((prev) => ({ ...prev, [card.itemId]: "revealed" }));
        if (!muted && !godPack) {
          const opts = { volume: Math.min(1, volume), ignoreMutePreference: true };
          if (card.rarityCode === "LEGENDARY") {
            playLegendaryRewardSound(opts);
          } else if (card.rarityCode === "EPIC") {
            playEpicRewardSound(opts);
          } else if (card.rarityCode === "RARE") {
            playRareRewardSound({ ...opts, volume: Math.min(1, volume * 0.85) });
          } else if (card.rarityCode === "UNCOMMON") {
            playUncommonRewardSound({ ...opts, volume: Math.min(1, volume * 0.7) });
          }
        }
      }, Math.round(slot.revealAtSec * 1000));
      timers.push(revealTimer);
    });

    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [active, phase, muted, volume]);

  const packArtwork = active
    ? PACK_ARTWORK_BY_CODE[active.packCode] || active.packImageUrl || "/packs/basic-pack.jpg"
    : "/packs/basic-pack.jpg";

  const { visible: visibleCards, hiddenCount } = active
    ? selectVisibleCards(active.cards)
    : { visible: [], hiddenCount: 0 };
  const overlayLayout = getOverlayLayoutClasses(visibleCards.length);
  const topRowCards = visibleCards.slice(0, overlayLayout.topRowCount);
  const bottomRowCards = visibleCards.slice(overlayLayout.topRowCount);
  const isGodPack = active ? isGodPackEvent(active) : false;

  const revealedVisibleCards = visibleCards.filter((c) => cardStates[c.itemId] === "revealed");
  const legendaryCount = revealedVisibleCards.filter((c) => c.rarityCode === "LEGENDARY").length;
  const epicCount = revealedVisibleCards.filter((c) => c.rarityCode === "EPIC").length;
  const newCount = revealedVisibleCards.filter((c) => c.wasNewDiscovery).length;

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent p-3">
      <div
        style={{
          transform: fitScale < 1 ? `scale(${fitScale})` : undefined,
          transformOrigin: "center center",
        }}
      >
      <AnimatePresence mode="wait">
        {active && phase === "intro" ? (
          <motion.div
            key={`${active.id}-intro`}
            initial={{ opacity: 0, scale: 0.78, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.06, y: -10 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative flex w-[380px] flex-col items-center gap-3 rounded-3xl border bg-obsidian/92 p-5 text-center backdrop-blur-xl",
              isGodPack
                ? "border-amber-400/50 shadow-[0_0_18px_rgba(251,191,36,0.22),0_8px_22px_rgba(0,0,0,0.55)]"
                : "border-white/15 shadow-[0_0_16px_rgba(255,46,76,0.14),0_8px_22px_rgba(0,0,0,0.55)]",
            )}
          >
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-4 py-1 text-[11px] font-black uppercase tracking-[0.22em]",
                isGodPack
                  ? "border-amber-300/60 bg-amber-500/20 text-amber-200"
                  : "border-crimson-400/40 bg-crimson-500/15 text-crimson-200",
              )}
            >
              {isGodPack ? (
                <>
                  <Crown className="h-4 w-4 text-amber-300" />
                  ⚡ ¡¡¡GOD PACK!!! ⚡
                </>
              ) : (
                <>
                  <PackageOpen className="h-3.5 w-3.5 text-crimson-300" />
                  ABRIENDO SOBRE · {getSourceLabel(active.source)}
                </>
              )}
            </div>

            <motion.div
              animate={{ rotate: [-2, 2, -2], scale: [1, 1.03, 1] }}
              transition={{ duration: 0.85, repeat: Infinity, ease: "easeInOut" }}
              className="relative aspect-[4/3] w-64 overflow-hidden rounded-2xl border border-white/20 bg-obsidian shadow-[0_10px_35px_rgba(0,0,0,0.65)]"
            >
              <Image
                src={packArtwork}
                alt={active.packName}
                fill
                priority
                unoptimized
                sizes="256px"
                className="object-cover object-center"
              />
            </motion.div>

            <div>
              <p className="font-display text-lg font-black uppercase tracking-wider text-white">
                <span className="text-crimson-400">@{active.collectorDisplayName}</span>
              </p>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-200">
                {active.packName}
              </p>
            </div>
          </motion.div>
        ) : active && phase === "reveal" ? (
          <motion.div
            key={`${active.id}-reveal`}
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -14 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative flex flex-col gap-2.5 rounded-3xl border bg-obsidian/92 px-4 py-3.5 backdrop-blur-xl transition-colors duration-500",
              overlayLayout.containerClass,
              isGodPack
                ? "border-amber-400/50 shadow-[0_0_18px_rgba(251,191,36,0.24),0_8px_22px_rgba(0,0,0,0.55)]"
                : legendaryCount > 0
                  ? "border-crimson-500/45 shadow-[0_0_18px_rgba(255,46,76,0.22),0_8px_22px_rgba(0,0,0,0.55)]"
                  : epicCount > 0
                    ? "border-purple-400/40 shadow-[0_0_16px_rgba(168,85,247,0.2),0_8px_22px_rgba(0,0,0,0.55)]"
                    : "border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.55)]",
            )}
          >
            {isGodPack ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-crimson-600/35 via-amber-500/30 to-crimson-600/35 px-4 py-2 text-center">
                <Crown className="h-5 w-5 text-amber-300" />
                <span className="font-display text-lg font-black uppercase tracking-[0.24em] text-amber-200">
                  ⚡ ¡¡¡GOD PACK! 5 CARTAS LEGENDARIAS (0,05%) ⚡
                </span>
                <Crown className="h-5 w-5 text-amber-300" />
              </div>
            ) : legendaryCount > 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.88, y: -8 }}
                animate={{ opacity: 1, scale: [1, 1.02, 1], y: 0 }}
                transition={{ duration: 0.6 }}
                className="relative flex items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-amber-400/80 bg-gradient-to-r from-crimson-600/35 via-amber-500/25 to-crimson-600/35 px-4 py-2 text-center shadow-[0_0_35px_rgba(255,46,76,0.45)]"
              >
                <Crown className="h-5 w-5 animate-bounce text-amber-300" />
                <span className="font-display text-base font-black uppercase tracking-[0.24em] text-amber-200">
                  ¡LEGENDARIA!
                </span>
                <Crown className="h-5 w-5 animate-bounce text-amber-300" />
              </motion.div>
            ) : epicCount > 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.88, y: -8 }}
                animate={{ opacity: 1, scale: [1, 1.02, 1], y: 0 }}
                transition={{ duration: 0.6 }}
                className="relative flex items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-purple-400/80 bg-gradient-to-r from-purple-600/35 via-fuchsia-500/25 to-purple-600/35 px-4 py-2 text-center shadow-[0_0_30px_rgba(168,85,247,0.45)]"
              >
                <Sparkles className="h-5 w-5 animate-pulse text-fuchsia-300" />
                <span className="font-display text-base font-black uppercase tracking-[0.24em] text-purple-200">
                  ¡ÉPICA!
                </span>
                <Sparkles className="h-5 w-5 animate-pulse text-fuchsia-300" />
              </motion.div>
            ) : null}
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-md border border-white/20 bg-obsidian">
                  <Image
                    src={packArtwork}
                    alt={active.packName}
                    fill
                    unoptimized
                    sizes="64px"
                    className="object-cover object-center"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-crimson-500/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-crimson-200">
                      {getSourceLabel(active.source)}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      {active.packName}
                    </span>
                  </div>
                  <p className="mt-0.5 font-display text-lg font-black uppercase tracking-wide text-white">
                    <span className="text-crimson-400">@{active.collectorDisplayName}</span> ha
                    abierto {active.cards.length}{" "}
                    {active.cards.length === 1 ? "carta" : "cartas"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {legendaryCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-crimson-600/35 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-200">
                    <Crown className="h-3.5 w-3.5 text-amber-300" />
                    {legendaryCount} {legendaryCount === 1 ? "Legendaria" : "Legendarias"}
                  </span>
                ) : null}
                {epicCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/70 bg-purple-600/30 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-purple-200">
                    <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                    {epicCount} {epicCount === 1 ? "Épica" : "Épicas"}
                  </span>
                ) : null}
                {newCount > 0 ? (
                  <span className="rounded-full border border-emerald-400/60 bg-emerald-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-200">
                    +{newCount} {newCount === 1 ? "Nueva" : "Nuevas"}
                  </span>
                ) : null}
                {hiddenCount > 0 ? (
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200">
                    +{hiddenCount} más
                  </span>
                ) : null}
              </div>
            </div>

            {/* Cards Rows: 3 cards (2+1), 4 cards (2+2), 5 cards (3+2), 6 cards (3+3) */}
            <div className="card-stage-3d flex flex-col items-center gap-3">
              {[topRowCards, bottomRowCards]
                .filter((row) => row.length > 0)
                .map((row, rowIdx) => (
                  <div key={`row-${rowIdx}`} className="flex items-stretch justify-center gap-3">
                    {row.map((card) => {
                const state = cardStates[card.itemId] ?? "back";
                const isRevealed = state === "revealed";
                const isCharging = state === "charging";
                const isChargingLeg = isCharging && card.rarityCode === "LEGENDARY";
                const isChargingEpic = isCharging && card.rarityCode === "EPIC";
                const isChargingRare = isCharging && card.rarityCode === "RARE";

                if (!isRevealed) {
                  return (
                    <motion.div
                      key={`${card.itemId}-back`}
                      initial={{ opacity: 0, y: 18, scale: 0.92 }}
                      animate={
                        isChargingLeg || isChargingEpic
                          ? {
                              opacity: 1,
                              y: 0,
                              x: [0, -4, 4, -5, 5, -3, 3, 0],
                              scale: [1, 1.03, 1.06],
                            }
                          : isChargingRare
                            ? {
                                opacity: 1,
                                y: 0,
                                x: [0, -3, 3, -3, 3, 0],
                                scale: [1, 1.02, 1.04],
                              }
                            : { opacity: 1, y: 0, scale: 1 }
                      }
                      transition={
                        isCharging
                          ? {
                              duration: isChargingLeg ? 1.25 : isChargingEpic ? 0.9 : 0.5,
                              ease: "easeInOut",
                            }
                          : { duration: 0.35 }
                      }
                      className={cn(
                        "card-gpu relative flex flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 p-2.5",
                        overlayLayout.cardWidthClass,
                        overlayLayout.cardHeightClass,
                        isChargingLeg
                          ? "border-amber-400 bg-gradient-to-br from-[#3d0a18] via-[#210710] to-[#120409] shadow-[0_0_50px_rgba(255,46,76,0.85)]"
                          : isChargingEpic
                            ? "border-purple-400 bg-gradient-to-br from-[#2d1248] via-[#1a0b2e] to-[#0e061a] shadow-[0_0_40px_rgba(168,85,247,0.75)]"
                            : isChargingRare
                              ? "border-sky-400 bg-gradient-to-br from-[#0b2542] via-[#0c182e] to-[#070e1c] shadow-[0_0_32px_rgba(56,189,248,0.65)]"
                              : "border-slate-500/45 bg-gradient-to-br from-[#242936] via-[#151822] to-[#0c0e14] shadow-lg",
                      )}
                    >
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-0",
                          isChargingLeg
                            ? "animate-pulse bg-[radial-gradient(circle_at_50%_40%,rgba(255,46,76,0.55),rgba(251,191,36,0.22)_50%,transparent_75%)]"
                            : isChargingEpic
                              ? "animate-pulse bg-[radial-gradient(circle_at_50%_40%,rgba(168,85,247,0.5),transparent_72%)]"
                              : isChargingRare
                                ? "animate-pulse bg-[radial-gradient(circle_at_50%_40%,rgba(56,189,248,0.45),transparent_72%)]"
                                : "bg-[radial-gradient(circle_at_50%_38%,rgba(148,163,184,0.22),transparent_70%)]",
                        )}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.035)_0px,rgba(255,255,255,0.035)_2px,transparent_2px,transparent_12px)]" />
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-2 rounded-lg border",
                          isChargingLeg
                            ? "border-amber-400/60"
                            : isChargingEpic
                              ? "border-purple-400/55"
                              : isChargingRare
                                ? "border-sky-400/50"
                                : "border-slate-400/25",
                        )}
                      />
                      <div className="relative z-10 flex flex-col items-center gap-2">
                        <div
                          className={cn(
                            "relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 bg-black",
                            isChargingLeg
                              ? "border-amber-400 shadow-[0_0_32px_rgba(255,46,76,0.85)]"
                              : isChargingEpic
                                ? "border-purple-400 shadow-[0_0_28px_rgba(168,85,247,0.8)]"
                                : isChargingRare
                                  ? "border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.75)]"
                                  : "border-slate-400/60 shadow-[0_0_18px_rgba(148,163,184,0.3)]",
                          )}
                        >
                          <Image
                            src="/logo.png"
                            alt="GutaCrew Cards"
                            width={80}
                            height={80}
                            className="h-full w-full scale-105 object-cover"
                          />
                        </div>
                        <span
                          className={cn(
                            "font-display text-[10px] font-black uppercase tracking-[0.18em]",
                            isChargingLeg
                              ? "animate-pulse text-amber-300"
                              : isChargingEpic
                                ? "animate-pulse text-fuchsia-300"
                                : isChargingRare
                                  ? "animate-pulse text-sky-300"
                                  : "text-white/85",
                          )}
                        >
                          {isChargingLeg
                            ? "¡LEGENDARIA!"
                            : isChargingEpic
                              ? "¡ÉPICA!"
                              : isChargingRare
                                ? "¡RARA!"
                                : "GUTACREW"}
                        </span>
                      </div>
                    </motion.div>
                  );
                }

                return (
                <motion.div
                  key={`${card.itemId}-front`}
                  initial={{ opacity: 0.45, scale: 0.92, rotateY: 85 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  transition={{
                    duration: card.rarityCode === "LEGENDARY" ? 0.65 : 0.48,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={cn(
                    "card-gpu relative flex flex-col overflow-hidden rounded-xl border-2 bg-graphite-950/95",
                    overlayLayout.cardWidthClass,
                    overlayLayout.cardHeightClass,
                    (card.rarityCode === "LEGENDARY" || card.rarityCode === "EPIC") && "holo-sheen",
                    getCardFrameClasses(card.rarityCode),
                  )}
                >
                  {card.rarityCode === "LEGENDARY" ||
                  card.rarityCode === "EPIC" ||
                  card.rarityCode === "RARE" ? (
                    <motion.div
                      initial={{ opacity: 0.9, scale: 0.6 }}
                      animate={{ opacity: 0, scale: 1.5 }}
                      transition={{
                        duration: 0.85,
                        ease: "easeOut",
                      }}
                      className={cn(
                        "pointer-events-none absolute inset-0 z-20 rounded-xl border-2",
                        card.rarityCode === "LEGENDARY"
                          ? "border-amber-300 bg-amber-400/25 shadow-[0_0_40px_rgba(255,46,76,0.9)]"
                          : card.rarityCode === "EPIC"
                            ? "border-fuchsia-300 bg-purple-400/20 shadow-[0_0_32px_rgba(168,85,247,0.85)]"
                            : "border-sky-300 bg-sky-400/15 shadow-[0_0_24px_rgba(56,189,248,0.7)]",
                      )}
                    />
                  ) : null}
                  <div
                    className={cn(
                      "relative flex w-full items-center justify-center overflow-hidden bg-graphite-950",
                      overlayLayout.cardArtHeight,
                    )}
                  >
                    <div
                      className="pointer-events-none absolute inset-0 opacity-35"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${card.rarityColorHex}, transparent 72%)`,
                      }}
                    />
                    <CardArtwork
                      src={card.frontImageUrl}
                      alt={card.name}
                      categoryCode={card.categoryCode}
                      rarityColorHex={card.rarityColorHex}
                      sizes="185px"
                      variant="overlay"
                    />
                    {card.wasNewDiscovery ? (
                      <span className="absolute top-2 right-2 rounded bg-emerald-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-obsidian shadow">
                        ¡NUEVA!
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-1 border-t border-white/10 bg-obsidian/95 px-2.5 py-2 text-center">
                    <p
                      className="text-[10px] font-black uppercase tracking-[0.16em]"
                      style={{ color: card.rarityColorHex }}
                    >
                      {card.rarityName}
                    </p>
                    <p className="line-clamp-2 font-display text-xs font-extrabold uppercase leading-tight text-white">
                      {card.name}
                    </p>
                    <p className="truncate text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      {card.categoryName}
                    </p>
                  </div>
                </motion.div>
                );
              })}
                  </div>
                ))}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Usa !pack en el chat para abrir tu sobre gratis</span>
              <span>cards.gutacrew.com · @gutaardo16_</span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      </div>
    </div>
  );
}
