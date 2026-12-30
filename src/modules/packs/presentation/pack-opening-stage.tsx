"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownWideNarrow,
  BookOpen,
  Coins,
  Crown,
  Eye,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  isLegendarySoundMuted,
  playEpicRewardSound,
  playGodPackCelebrationSound,
  playLegendaryRewardSound,
  playRareRewardSound,
  playUncommonRewardSound,
  setLegendarySoundMuted,
} from "@/lib/audio/legendary-sound";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CardInspectModal } from "@/components/cards/card-inspect-modal";
import { CATEGORY_VISUALS, RARITY_VISUALS } from "@/components/cards/card-visuals";
import { TacticalCardBackSurface } from "@/components/cards/tactical-card-back";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CardCatalogItem } from "@/modules/cards/domain/types";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";
import type {
  OpenedCardDto,
  PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";

const PACK_ARTWORK_BY_CODE: Record<string, string> = {
  BASIC_PACK: "/packs/basic-pack.jpg",
  PREMIUM_PACK: "/packs/premium-pack.jpg",
  SPECIAL_PACK: "/packs/special-pack.jpg",
  LEGENDARY_PACK: "/packs/legendary-pack.jpg",
  RADIANT_PACK: "/packs/radiant-pack.jpg",
  EVENT_PACK: "/packs/event-pack.jpg",
};

const RARITY_RANK: Record<string, number> = {
  LEGENDARY: 5,
  EPIC: 4,
  RARE: 3,
  UNCOMMON: 2,
  COMMON: 1,
};

export function PackOpeningStage({
  opening,
  onClose,
}: {
  opening: PackOpeningResultDto;
  onClose: () => void;
  onBalanceUpdated?: (newBalance: number) => void;
}) {
  const isLegendaryTearPack =
    opening.pack.code === "LEGENDARY_PACK" ||
    opening.pack.packType === "LEGENDARY_PACK" ||
    opening.pack.code === "RADIANT_PACK" ||
    opening.pack.packType === "RADIANT_PACK";
  const [stage, setStage] = React.useState<"tear" | "burst" | "reveal">(
    isLegendaryTearPack ? "tear" : "burst",
  );
  const [tearProgress, setTearProgress] = React.useState(0);
  const [isTearing, setIsTearing] = React.useState(false);
  const [isTearRipped, setIsTearRipped] = React.useState(false);
  const tearTrackRef = React.useRef<HTMLDivElement | null>(null);
  const [revealedIndices, setRevealedIndices] = React.useState<Set<number>>(() => new Set());
  const [chargingSlots, setChargingSlots] = React.useState<
    Record<number, "RARE" | "EPIC" | "LEGENDARY">
  >({});
  const [legendaryFlash, setLegendaryFlash] = React.useState<OpenedCardDto | null>(null);
  const [epicFlash, setEpicFlash] = React.useState<OpenedCardDto | null>(null);
  const [inspectedEntry, setInspectedEntry] = React.useState<CollectionSlotItem | null>(null);
  const suspenseTimersRef = React.useRef<number[]>([]);

  function handleInspectOpenedCard(item: OpenedCardDto) {
    const initialEntry: CollectionSlotItem = {
      slotNumber: item.slotIndex,
      collectionId: opening.openingId,
      collectionSlug: "",
      collectionName: item.card.categoryName,
      discovered: true,
      quantity: item.newQuantity,
      duplicates: Math.max(0, item.newQuantity - 1),
      firstAcquiredAt: new Date().toISOString(),
      card: {
        id: item.card.id,
        code: item.card.code,
        name: item.card.name,
        description: item.card.description,
        subcategory: item.card.subcategory,
        frontImageUrl: item.card.frontImageUrl,
        backImageUrl: item.card.backImageUrl,
        season: item.card.season,
        publishedAt: new Date().toISOString(),
        countsForMainAlbum: true,
        metadata: {},
        category: {
          id: item.card.categoryCode,
          code: item.card.categoryCode,
          name: item.card.categoryName,
          icon: "",
        },
        rarity: {
          id: item.card.rarityCode,
          code: item.card.rarityCode,
          name: item.card.rarityName,
          colorHex: item.card.rarityColorHex,
          rankOrder: RARITY_RANK[item.card.rarityCode] ?? 1,
          effectStyle: "",
        },
      },
    };
    setInspectedEntry(initialEntry);

    void fetch(`/api/v1/cards/${encodeURIComponent(item.card.id)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { card?: CardCatalogItem } } | null) => {
        const fullCard = json?.data?.card;
        if (!fullCard) return;
        setInspectedEntry((prev) =>
          prev && prev.card.id === fullCard.id ? { ...prev, card: fullCard } : prev,
        );
      })
      .catch(() => undefined);
  }

  React.useEffect(() => {
    const timers = suspenseTimersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);
  const [soundMuted, setSoundMuted] = React.useState<boolean>(() => isLegendarySoundMuted());
  const [sortBestFirst, setSortBestFirst] = React.useState(false);

  const isBulkOpening = opening.items.length > 5;
  const isGodPack =
    opening.items.length >= 5 &&
    opening.items.every((item) => item.card.rarityCode === "LEGENDARY");
  const [godPackBanner, setGodPackBanner] = React.useState(isGodPack);

  React.useEffect(() => {
    if (!isGodPack) return;
    playGodPackCelebrationSound({ volume: 0.48 });
    const showTimer = window.setTimeout(() => {
      setGodPackBanner(true);
    }, 0);
    const hideTimer = window.setTimeout(() => {
      setGodPackBanner(false);
    }, 3600);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [opening.openingId, isGodPack]);

  function revealLowRaritiesOnly() {
    setRevealedIndices((prev) => {
      const next = new Set(prev);
      for (const item of opening.items) {
        if (item.card.rarityCode === "COMMON" || item.card.rarityCode === "UNCOMMON") {
          next.add(item.slotIndex);
        }
      }
      return next;
    });
  }

  const displayedItems = React.useMemo(() => {
    if (!sortBestFirst) return opening.items;
    return [...opening.items].sort((a, b) => {
      const diff = (RARITY_RANK[b.card.rarityCode] ?? 0) - (RARITY_RANK[a.card.rarityCode] ?? 0);
      if (diff !== 0) return diff;
      if (a.wasNewDiscovery !== b.wasNewDiscovery) return a.wasNewDiscovery ? -1 : 1;
      return a.slotIndex - b.slotIndex;
    });
  }, [opening.items, sortBestFirst]);

  React.useEffect(() => {
    if (stage !== "burst") return;
    const timer = window.setTimeout(() => {
      setStage("reveal");
    }, 950);
    return () => window.clearTimeout(timer);
  }, [opening.openingId, stage]);

  function finishLegendaryTear() {
    if (isTearRipped) return;
    setIsTearRipped(true);
    setTearProgress(100);
    setIsTearing(false);
    playRareRewardSound();
    const t = window.setTimeout(() => {
      setStage("burst");
    }, 620);
    suspenseTimersRef.current.push(t);
  }

  function updateTearFromClientX(clientX: number) {
    const track = tearTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setTearProgress(pct);
    if (pct >= 85) {
      finishLegendaryTear();
    }
  }

  const allRevealed = revealedIndices.size === opening.items.length;
  const newCount = opening.items.filter((i) => i.wasNewDiscovery).length;
  const duplicateCount = opening.items.length - newCount;
  const legendaryCount = opening.items.filter((i) => i.card.rarityCode === "LEGENDARY").length;
  const epicCount = opening.items.filter((i) => i.card.rarityCode === "EPIC").length;
  const rareCount = opening.items.filter((i) => i.card.rarityCode === "RARE").length;

  function completeReveal(item: OpenedCardDto, playEffects = true) {
    setChargingSlots((prev) => {
      if (!(item.slotIndex in prev)) return prev;
      const next = { ...prev };
      delete next[item.slotIndex];
      return next;
    });
    setRevealedIndices((prev) => {
      if (prev.has(item.slotIndex)) return prev;
      const next = new Set(prev);
      next.add(item.slotIndex);
      return next;
    });
    if (!playEffects) return;
    if (item.card.rarityCode === "LEGENDARY") {
      playLegendaryRewardSound();
      setEpicFlash(null);
      setLegendaryFlash(item);
      window.setTimeout(() => {
        setLegendaryFlash((current) =>
          current?.slotIndex === item.slotIndex ? null : current,
        );
      }, 2400);
    } else if (item.card.rarityCode === "EPIC") {
      playEpicRewardSound();
      setEpicFlash(item);
      window.setTimeout(() => {
        setEpicFlash((current) =>
          current?.slotIndex === item.slotIndex ? null : current,
        );
      }, 1900);
    } else if (item.card.rarityCode === "RARE") {
      playRareRewardSound();
    } else if (item.card.rarityCode === "UNCOMMON") {
      playUncommonRewardSound();
    }
  }

  function revealCard(item: OpenedCardDto) {
    if (revealedIndices.has(item.slotIndex) || item.slotIndex in chargingSlots) return;

    if (
      item.card.rarityCode === "LEGENDARY" ||
      item.card.rarityCode === "EPIC" ||
      item.card.rarityCode === "RARE"
    ) {
      const rarity = item.card.rarityCode;
      const delayMs = rarity === "LEGENDARY" ? 1300 : rarity === "EPIC" ? 950 : 550;
      setChargingSlots((prev) => ({ ...prev, [item.slotIndex]: rarity }));
      const t = window.setTimeout(() => {
        completeReveal(item, true);
      }, delayMs);
      suspenseTimersRef.current.push(t);
      return;
    }

    completeReveal(item, true);
  }

  function revealAll() {
    const unrevealed = opening.items.filter(
      (i) => !revealedIndices.has(i.slotIndex) && !(i.slotIndex in chargingSlots),
    );
    if (unrevealed.length === 0) return;

    const normalItems = unrevealed.filter(
      (i) => i.card.rarityCode !== "LEGENDARY" && i.card.rarityCode !== "EPIC",
    );
    const epicItems = unrevealed.filter((i) => i.card.rarityCode === "EPIC");
    const legItems = unrevealed.filter((i) => i.card.rarityCode === "LEGENDARY");

    if (normalItems.length > 0) {
      setRevealedIndices((prev) => {
        const next = new Set(prev);
        for (const item of normalItems) next.add(item.slotIndex);
        return next;
      });
    }

    if (legItems.length === 0 && epicItems.length === 0) {
      if (normalItems.some((i) => i.card.rarityCode === "RARE")) {
        playRareRewardSound();
      } else if (normalItems.some((i) => i.card.rarityCode === "UNCOMMON")) {
        playUncommonRewardSound();
      }
      return;
    }

    // Suspense buildup for Epic & Legendary cards even on "Revelar todas"
    setChargingSlots((prev) => {
      const next = { ...prev };
      for (const item of epicItems) next[item.slotIndex] = "EPIC";
      for (const item of legItems) next[item.slotIndex] = "LEGENDARY";
      return next;
    });

    if (epicItems.length > 0) {
      const tEpic = window.setTimeout(() => {
        epicItems.forEach((item, idx) => completeReveal(item, idx === 0 && legItems.length === 0));
      }, 950);
      suspenseTimersRef.current.push(tEpic);
    }

    if (legItems.length > 0) {
      const tLeg = window.setTimeout(() => {
        legItems.forEach((item, idx) => completeReveal(item, idx === 0));
      }, 1500);
      suspenseTimersRef.current.push(tLeg);
    }
  }

  function toggleSoundMute() {
    const next = !soundMuted;
    setSoundMuted(next);
    setLegendarySoundMuted(next);
    if (!next) {
      playLegendaryRewardSound();
    }
  }

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center overflow-y-auto overscroll-contain bg-obsidian/97 p-4 sm:bg-obsidian/94 sm:p-8 sm:backdrop-blur-md",
        isBulkOpening ? "justify-start" : "justify-center",
      )}
    >
      {/* God Pack Royal Trumpet Celebration Shockwave */}
      <AnimatePresence>
        {godPackBanner ? (
          <motion.div
            key="godpack-burst"
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-radial from-amber-500/45 via-crimson-500/25 to-transparent"
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="flex flex-col items-center gap-2 rounded-2xl border-2 border-amber-400 bg-obsidian/95 px-10 py-6 text-center shadow-[0_0_95px_rgba(251,191,36,0.75)]"
            >
              <Crown className="h-11 w-11 text-amber-300" />
              <p className="font-display text-3xl font-black uppercase tracking-[0.22em] text-amber-300">
                ⚡ ¡¡¡GOD PACK!!! ⚡
              </p>
              <p className="font-display text-lg font-bold uppercase tracking-wider text-white">
                ¡5 CARTAS LEGENDARIAS! (0,05%)
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Epic Shockwave Overlay */}
      <AnimatePresence>
        {epicFlash && !legendaryFlash ? (
          <motion.div
            key="epic-burst"
            initial={{ opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.12 }}
            transition={{ duration: 0.32 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-radial from-purple-500/35 via-fuchsia-500/15 to-transparent"
          >
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.3, opacity: 0 }}
              transition={{ duration: 0.85, ease: "easeOut" }}
              className="absolute h-56 w-56 rounded-full border-2 border-purple-400/80 shadow-[0_0_50px_rgba(168,85,247,0.7)]"
            />
            <motion.div
              initial={{ y: 20, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              className="relative flex flex-col items-center gap-3 rounded-2xl border border-purple-400/80 bg-obsidian/94 px-7 py-5 text-center shadow-[0_0_65px_rgba(168,85,247,0.6)]"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 animate-pulse text-fuchsia-300" />
                <p className="font-display text-xl font-black uppercase tracking-[0.2em] text-purple-300">
                  ¡Carta Épica!
                </p>
              </div>
              <div className="relative flex h-52 w-40 items-center justify-center overflow-hidden rounded-xl border-2 border-purple-400/80 bg-graphite-950 p-2 shadow-[0_0_28px_rgba(168,85,247,0.45)]">
                <div
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${epicFlash.card.rarityColorHex}, transparent 72%)`,
                  }}
                />
                <CardArtwork
                  src={epicFlash.card.frontImageUrl}
                  alt={epicFlash.card.name}
                  categoryCode={epicFlash.card.categoryCode}
                  rarityColorHex={epicFlash.card.rarityColorHex}
                  sizes="170px"
                  variant="overlay"
                />
              </div>
              <p className="max-w-[260px] truncate font-display text-base font-bold uppercase text-white">
                {epicFlash.card.name}
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Legendary Shockwave Overlay */}
      <AnimatePresence>
        {legendaryFlash ? (
          <motion.div
            key="legendary-burst"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-radial from-crimson-500/40 via-amber-500/18 to-transparent"
          >
            <motion.div
              initial={{ scale: 0.35, opacity: 0.95 }}
              animate={{ scale: 2.6, opacity: 0 }}
              transition={{ duration: 0.95, ease: "easeOut" }}
              className="absolute h-64 w-64 rounded-full border-2 border-amber-400/90 shadow-[0_0_65px_rgba(255,46,76,0.85)]"
            />
            <motion.div
              initial={{ y: 20, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-400/80 bg-obsidian/94 px-7 py-5 text-center shadow-[0_0_80px_rgba(255,46,76,0.65)]"
            >
              <div className="flex items-center gap-2">
                <Crown className="h-6 w-6 animate-bounce text-amber-400" />
                <p className="font-display text-xl font-black uppercase tracking-[0.2em] text-amber-300">
                  ¡Carta Legendaria!
                </p>
              </div>
              <div className="relative flex h-56 w-44 items-center justify-center overflow-hidden rounded-xl border-2 border-amber-400/85 bg-graphite-950 p-2 shadow-[0_0_32px_rgba(255,46,76,0.5)]">
                <div
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${legendaryFlash.card.rarityColorHex}, transparent 72%)`,
                  }}
                />
                <CardArtwork
                  src={legendaryFlash.card.frontImageUrl}
                  alt={legendaryFlash.card.name}
                  categoryCode={legendaryFlash.card.categoryCode}
                  rarityColorHex={legendaryFlash.card.rarityColorHex}
                  sizes="190px"
                  variant="overlay"
                />
              </div>
              <p className="max-w-[260px] truncate font-display text-base font-bold uppercase text-white">
                {legendaryFlash.card.name}
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="relative flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <Badge variant="crimson">Apertura Verificada en Servidor</Badge>
            <h2 className="mt-1.5 font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl">
              {opening.pack.name}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleSoundMute}
              title={
                soundMuted
                  ? "Activar sonido de premio al sacar una Legendaria"
                  : "Silenciar sonido de premio Legendario"
              }
            >
              {soundMuted ? (
                <VolumeX className="h-4 w-4 text-slate-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-300" />
              )}
              <span className="hidden sm:inline">{soundMuted ? "Silencio" : "Sonido"}</span>
            </Button>
            {stage === "reveal" && isBulkOpening && !allRevealed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={revealLowRaritiesOnly}
                title="Revela Comunes y Poco Comunes al instante y deja boca abajo solo Raras, Épicas y Legendarias"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Solo Highlights (Raras+)
              </Button>
            ) : null}
            {stage === "reveal" && isBulkOpening ? (
              <Button
                type="button"
                variant={sortBestFirst ? "primary" : "outline"}
                size="sm"
                onClick={() => setSortBestFirst((prev) => !prev)}
              >
                <ArrowDownWideNarrow className="h-4 w-4" />
                {sortBestFirst ? "Mejores arriba ✓" : "Ordenar por rareza"}
              </Button>
            ) : null}
            {stage === "reveal" && !allRevealed ? (
              <Button type="button" variant={isBulkOpening ? "primary" : "secondary"} size="sm" onClick={revealAll}>
                <Eye className="h-4 w-4" />
                Revelar todas ({opening.items.length})
              </Button>
            ) : null}
            <Button type="button" variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {stage === "reveal" && isBulkOpening && allRevealed ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-graphite-900/80 px-4 py-2.5 text-xs">
            <span className="font-semibold uppercase tracking-wider text-slate-400">
              Resumen del lote:
            </span>
            <Badge variant="legendary">{legendaryCount} Legendarias</Badge>
            <Badge variant="epic">{epicCount} Épicas</Badge>
            <Badge variant="rare">{rareCount} Raras</Badge>
            <Badge variant="uncommon">+{newCount} Nuevas</Badge>
            <Badge variant="default">{duplicateCount} Duplicados</Badge>
          </div>
        ) : null}

        {/* Stage 0: Interactive Foil Tear (Exclusive to Legendary Pack) */}
        {stage === "tear" ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center gap-5 py-4 select-none">
            <div className="text-center">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-amber-300">
                Apertura Exclusiva · {opening.pack.name}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Arrastra las tijeras <strong className="text-amber-200">✂️</strong> de izquierda a
                derecha para rasgar el sobre
              </p>
            </div>

            <div
              className="relative h-[350px] w-[244px] transition-transform duration-150"
              style={{
                perspective: "1100px",
                transformStyle: "preserve-3d",
                transform: isTearRipped
                  ? "perspective(1100px) scale(1.04)"
                  : `perspective(1100px) rotateY(${(tearProgress / 100) * 14 - 7}deg) rotateX(${(tearProgress / 100) * -4}deg)`,
              }}
            >
              {/* Ambient crimson/gold aura (intensifies as you rip) */}
              <div
                className="pointer-events-none absolute -inset-8 rounded-full bg-crimson-500/30 blur-3xl transition-opacity duration-300"
                style={{ opacity: 0.45 + (tearProgress / 100) * 0.55 }}
              />

              {/* Inner glowing card edge peeking out from inside the torn pack */}
              <div
                className="pointer-events-none absolute top-[62px] right-4 left-4 z-10 h-28 rounded-t-xl border-2 border-amber-300/80 bg-gradient-to-b from-amber-200/30 via-crimson-500/25 to-obsidian shadow-[0_0_32px_rgba(251,191,36,0.65)] transition-all duration-500"
                style={{
                  opacity: isTearRipped ? 1 : Math.max(0, (tearProgress - 20) / 80),
                  transform: isTearRipped
                    ? "translateY(-44px) scale(1.02)"
                    : `translateY(${Math.max(0, 18 - tearProgress * 0.28)}px)`,
                }}
              >
                <div className="flex h-full flex-col items-center justify-start pt-3">
                  <Sparkles className="h-5 w-5 animate-pulse text-amber-300" />
                </div>
              </div>

              {/* Blinding light slit right along the tear seam */}
              <div
                className="pointer-events-none absolute top-[84px] right-1 left-1 z-25 h-2 rounded-full bg-gradient-to-r from-amber-200 via-white to-amber-300 blur-[3px] transition-all duration-200"
                style={{
                  opacity: isTearRipped ? 1 : tearProgress / 100,
                  transform: isTearRipped ? "scaleX(1.35) scaleY(3.5)" : `scaleX(${Math.max(0.05, tearProgress / 100)})`,
                }}
              />

              {/* TOP FOIL FLAP (physically peels back & flies off in 3D when ripped) */}
              <div
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl border-2 border-crimson-400/80 bg-obsidian shadow-[0_0_40px_rgba(255,46,76,0.4)] transition-all"
                style={{
                  clipPath: "inset(0 0 74% 0)",
                  transformOrigin: "left 26%",
                  transitionDuration: isTearRipped ? "580ms" : "80ms",
                  transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                  transform: isTearRipped
                    ? "translate3d(120px, -135px, 60px) rotateZ(30deg) rotateX(48deg) scale(0.88)"
                    : `translate3d(${tearProgress * 0.08}px, ${-tearProgress * 0.14}px, ${tearProgress * 0.25}px) rotateZ(${tearProgress * 0.11}deg) rotateX(${tearProgress * 0.22}deg)`,
                  opacity: isTearRipped ? 0 : 1,
                }}
              >
                <Image
                  src={PACK_ARTWORK_BY_CODE[opening.pack.code] ?? "/packs/legendary-pack.jpg"}
                  alt={opening.pack.name}
                  fill
                  unoptimized
                  sizes="250px"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-black/35" />
              </div>

              {/* BOTTOM PACK BODY (stays & drops slightly as cards emerge) */}
              <div
                className="pointer-events-none absolute inset-0 z-15 overflow-hidden rounded-2xl border-2 border-crimson-400/80 bg-obsidian shadow-[0_0_45px_rgba(255,46,76,0.45)] transition-all duration-500"
                style={{
                  clipPath: "inset(25.5% 0 0 0)",
                  transform: isTearRipped ? "translateY(26px) scale(0.97)" : "translateY(0)",
                }}
              >
                <Image
                  src={PACK_ARTWORK_BY_CODE[opening.pack.code] ?? "/packs/legendary-pack.jpg"}
                  alt={opening.pack.name}
                  fill
                  unoptimized
                  sizes="250px"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/75 via-transparent to-transparent" />
                <div className="absolute right-0 bottom-3 left-0 text-center">
                  <span className="rounded-full border border-amber-400/60 bg-obsidian/85 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-widest text-amber-300">
                    {opening.pack.name}
                  </span>
                </div>
              </div>

              {/* Interactive Tear Line across top seam (hidden once ripped) */}
              {!isTearRipped ? (
                <div
                  ref={tearTrackRef}
                  onPointerDown={(e) => {
                    setIsTearing(true);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updateTearFromClientX(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (isTearing) updateTearFromClientX(e.clientX);
                  }}
                  onPointerUp={() => {
                    if (tearProgress < 85 && !isTearRipped) {
                      setIsTearing(false);
                      setTearProgress(0);
                    }
                  }}
                  className="absolute top-[70px] -right-4 -left-4 z-30 flex h-11 cursor-ew-resize items-center touch-none"
                >
                  <div className="relative h-1.5 w-full rounded-full bg-white/25 backdrop-blur-sm">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-crimson-500 via-amber-400 to-yellow-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]"
                      style={{ width: `${tearProgress}%` }}
                    />
                    <div
                      className="absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300 bg-obsidian text-sm shadow-[0_0_20px_rgba(251,191,36,0.85)]"
                      style={{ left: `${tearProgress}%` }}
                    >
                      ✂️
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <Button type="button" variant="ghost" size="sm" onClick={finishLegendaryTear}>
              Abrir directo →
            </Button>
          </div>
        ) : stage === "burst" ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center gap-6">
            {(() => {
              const packArtwork =
                PACK_ARTWORK_BY_CODE[opening.pack.code] ??
                PACK_ARTWORK_BY_CODE[opening.pack.packType] ??
                null;
              return (
                <motion.div
                  initial={{ scale: 0.85, rotate: -3 }}
                  animate={{
                    scale: [0.92, 1.07, 0.98, 1.18],
                    rotate: [-3, 3, -4, 0],
                  }}
                  transition={{ duration: 0.9, ease: "easeInOut" }}
                  className="holo-sheen relative flex aspect-[4/3] w-72 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-crimson-500/80 bg-gradient-to-br from-graphite-800 via-graphite-950 to-obsidian shadow-[0_0_80px_rgba(255,46,76,0.5)] sm:w-88"
                >
                  {packArtwork ? (
                    <Image
                      src={packArtwork}
                      alt={opening.pack.name}
                      fill
                      priority
                      unoptimized
                      sizes="480px"
                      className="object-cover object-center"
                    />
                  ) : (
                    <div className="tactical-clip flex h-20 w-20 items-center justify-center bg-gradient-to-br from-crimson-500 to-crimson-600 font-display text-2xl font-black text-white">
                      VC
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian/95 via-obsidian/60 to-transparent px-4 py-3 text-center">
                    <p className="font-display text-sm font-bold uppercase tracking-[0.22em] text-white">
                      Abriendo pack...
                    </p>
                  </div>
                </motion.div>
              );
            })()}
          </div>
        ) : (
          <>
            {/* Stage B: Interactive Card-by-Card Reveal (always centered, adapts from 1 pack to bulk) */}
            <div
              className={cn(
                "flex flex-wrap items-center justify-center",
                isBulkOpening ? "gap-3" : "gap-4 sm:gap-5",
              )}
            >
              {displayedItems.map((item, idx) => {
                const isRevealed = revealedIndices.has(item.slotIndex);
                const rarityStyle = RARITY_VISUALS[item.card.rarityCode];
                const categoryStyle = CATEGORY_VISUALS[item.card.categoryCode];
                const CategoryIcon = categoryStyle.icon;
                const hasCustomArtwork =
                  item.card.categoryCode === "TITLES" ||
                  (Boolean(item.card.frontImageUrl) &&
                    item.card.frontImageUrl !== "/placeholders/card-emblem.svg");

                return (
                  <motion.div
                    key={`${opening.openingId}-${item.slotIndex}`}
                    initial={{ opacity: 0, y: 20, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: isBulkOpening ? Math.min(idx * 0.025, 0.45) : idx * 0.07,
                      type: "spring",
                      stiffness: 280,
                      damping: 24,
                    }}
                    className={cn(
                      "card-stage-3d",
                      isBulkOpening
                        ? "w-[calc(50%-0.5rem)] sm:w-[180px] lg:w-[196px]"
                        : opening.items.length <= 3
                          ? "w-[calc(50%-0.5rem)] sm:w-[225px] lg:w-[250px]"
                          : "w-[calc(50%-0.5rem)] sm:w-[195px] lg:w-[205px]",
                    )}
                  >
                    {!isRevealed ? (
                      (() => {
                        const chargingRarity = chargingSlots[item.slotIndex] ?? null;
                        const isChargingLeg = chargingRarity === "LEGENDARY";
                        const isChargingEpic = chargingRarity === "EPIC";
                        const isChargingRare = chargingRarity === "RARE";
                        return (
                          <motion.button
                            type="button"
                            whileHover={chargingRarity ? undefined : { y: -6, scale: 1.03 }}
                            whileTap={chargingRarity ? undefined : { scale: 0.97 }}
                            animate={
                              isChargingLeg || isChargingEpic
                                ? {
                                    x: [0, -4, 4, -5, 5, -3, 3, 0],
                                    scale: [1, 1.03, 1.06],
                                  }
                                : isChargingRare
                                  ? {
                                      x: [0, -3, 3, -3, 3, 0],
                                      scale: [1, 1.02, 1.04],
                                    }
                                  : undefined
                            }
                            transition={
                              chargingRarity
                                ? {
                                    duration: isChargingLeg ? 1.25 : isChargingEpic ? 0.9 : 0.5,
                                    ease: "easeInOut",
                                  }
                                : undefined
                            }
                            onClick={() => revealCard(item)}
                            className="card-gpu touch-manipulation group relative aspect-[3/4.3] w-full cursor-pointer text-left focus:outline-none"
                          >
                            <TacticalCardBackSurface
                              tone={chargingRarity ?? "NEUTRAL"}
                              pulse={Boolean(chargingRarity)}
                              idSuffix={`pack-${opening.openingId}-${item.slotIndex}`}
                              title={
                                isChargingLeg
                                  ? "¡ALERTA LEGENDARIA!"
                                  : isChargingEpic
                                    ? "¡ENERGÍA ÉPICA!"
                                    : isChargingRare
                                      ? "¡ENERGÍA RARA!"
                                      : "GUTACREW CARDS"
                              }
                              subtitle={chargingRarity ? "Desbloqueando..." : "Pulsa para revelar"}
                              plateText={
                                isChargingLeg
                                  ? "EDICIÓN LEGENDARIA"
                                  : isChargingEpic
                                    ? "EDICIÓN ÉPICA"
                                    : isChargingRare
                                      ? "EDICIÓN RARA"
                                      : item.wasGuaranteedSlot
                                        ? "SLOT GARANTIZADO"
                                        : "TACTICAL COLLECTION"
                              }
                            />
                          </motion.button>
                        );
                      })()
                    ) : (
                      <motion.button
                        type="button"
                        onClick={() => handleInspectOpenedCard(item)}
                        initial={{ rotateY: 85, opacity: 0.45, scale: 0.95 }}
                        animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                        whileHover={{ y: -4, scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 300, damping: 24 }}
                        title="Pulsa para examinar esta carta en grande"
                        className={cn(
                          "card-gpu tactical-card-frame holo-sheen group relative flex aspect-[3/4.3] w-full cursor-pointer flex-col justify-between overflow-hidden border-2 bg-gradient-to-b from-[#171923] to-[#0e1017] p-3.5 text-left shadow-2xl",
                          rarityStyle.borderClass,
                        )}
                      >
                        <div
                          className={cn(
                            "pointer-events-none absolute inset-0 bg-gradient-to-b",
                            rarityStyle.glowClass,
                          )}
                        />
                        <span
                          className={cn(
                            "pointer-events-none absolute top-1.5 left-1.5 z-20 h-3 w-3 border-t-2 border-l-2",
                            rarityStyle.cornerBorderClass,
                          )}
                        />
                        <span
                          className={cn(
                            "pointer-events-none absolute top-1.5 right-1.5 z-20 h-3 w-3 border-t-2 border-r-2",
                            rarityStyle.cornerBorderClass,
                          )}
                        />
                        <span
                          className={cn(
                            "pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-3 w-3 border-b-2 border-l-2",
                            rarityStyle.cornerBorderClass,
                          )}
                        />
                        <span
                          className={cn(
                            "pointer-events-none absolute right-1.5 bottom-1.5 z-20 h-3 w-3 border-r-2 border-b-2",
                            rarityStyle.cornerBorderClass,
                          )}
                        />

                        <div className="relative z-10 flex items-center justify-between gap-1">
                          <Badge variant={rarityStyle.badgeVariant} className="text-[9px]">
                            {item.card.rarityName}
                          </Badge>
                          {item.wasNewDiscovery ? (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/40">
                              ¡NUEVA!
                            </span>
                          ) : (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-300">
                              x{item.newQuantity}
                            </span>
                          )}
                        </div>

                        <div className="card-art-grid relative z-10 my-2 flex flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-white/10 bg-obsidian/85 p-2.5">
                          <div
                            className="pointer-events-none absolute inset-0 opacity-25"
                            style={{
                              background: `radial-gradient(circle at 50% 45%, ${item.card.rarityColorHex}, transparent 72%)`,
                            }}
                          />
                          {hasCustomArtwork ? (
                            <CardArtwork
                              src={item.card.frontImageUrl}
                              alt={item.card.name}
                              categoryCode={item.card.categoryCode}
                              rarityColorHex={item.card.rarityColorHex}
                              sizes="(max-width: 640px) 45vw, 22vw"
                              variant="card"
                              hoverZoom
                            />
                          ) : (
                            <>
                              <div className="tactical-clip flex h-14 w-14 items-center justify-center border border-white/15 bg-graphite-900">
                                <CategoryIcon className={cn("h-7 w-7", categoryStyle.accentClass)} />
                              </div>
                              <span className="font-mono text-[10px] text-slate-400">
                                {item.card.code}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="relative z-10 border-t border-white/10 pt-2">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-crimson-400">
                              {item.card.categoryName}
                            </p>
                            <span className={cn("shrink-0 font-mono text-[9px] tracking-tighter", rarityStyle.starColorClass)}>
                              {rarityStyle.stars}
                            </span>
                          </div>
                          <h3 className="truncate font-display text-sm font-bold uppercase text-white">
                            {item.card.name}
                          </h3>
                        </div>
                      </motion.button>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Stage C: Final Summary Bar */}
            {allRevealed ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col justify-between gap-4 rounded-xl border border-crimson-500/35 bg-graphite-900/90 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Descubrimientos
                    </p>
                    <p className="font-mono text-lg font-bold text-emerald-300">
                      +{newCount} nuevas
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Experiencia
                    </p>
                    <p className="flex items-center gap-1 font-mono text-lg font-bold text-white">
                      <Sparkles className="h-4 w-4 text-crimson-400" />+{opening.xpGained} XP (N
                      {opening.newLevel})
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Saldo Restante
                    </p>
                    <p className="flex items-center gap-1 font-mono text-lg font-bold text-crimson-200">
                      <Coins className="h-4 w-4 text-crimson-400" />
                      {opening.balanceAfter.toLocaleString("es-ES")} GC
                    </p>
                  </div>
                  {legendaryCount >= 5 && opening.items.length === 5 ? (
                    <Badge variant="legendary" className="border-amber-400 bg-amber-500/20 text-amber-200">
                      <Crown className="h-3.5 w-3.5 text-amber-300" />
                      ⚡ ¡GOD PACK! 5 Legendarias
                    </Badge>
                  ) : legendaryCount > 0 ? (
                    <Badge variant="legendary">
                      <Crown className="h-3.5 w-3.5" />
                      {legendaryCount} Legendaria{legendaryCount > 1 ? "s" : ""}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="primary" onClick={onClose}>
                    Abrir otro pack
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/album">
                      <BookOpen className="h-4 w-4" />
                      Ir al Álbum
                    </Link>
                  </Button>
                </div>
              </motion.div>
            ) : (
              <p className="text-center text-xs text-slate-400">
                Haz clic en cada carta para revelarla ({revealedIndices.size}/{opening.items.length}
                )
              </p>
            )}
          </>
        )}
      </div>

      <CardInspectModal
        entry={inspectedEntry}
        onClose={() => setInspectedEntry(null)}
      />
    </div>
  );
}
