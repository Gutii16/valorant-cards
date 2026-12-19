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
  Recycle,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  isLegendarySoundMuted,
  playLegendaryRewardSound,
  setLegendarySoundMuted,
} from "@/lib/audio/legendary-sound";
import { RECYCLE_VALUE_BY_RARITY } from "@/modules/inventory/domain/types";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CATEGORY_VISUALS, RARITY_VISUALS } from "@/components/cards/card-visuals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  OpenedCardDto,
  PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";

const PACK_ARTWORK_BY_CODE: Record<string, string> = {
  BASIC_PACK: "/packs/basic-pack.jpg",
  PREMIUM_PACK: "/packs/premium-pack.jpg",
  SPECIAL_PACK: "/packs/special-pack.jpg",
  LEGENDARY_PACK: "/packs/legendary-pack.jpg",
  RADIANT_PACK: "/packs/radiant-pack.svg",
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
  onBalanceUpdated,
}: {
  opening: PackOpeningResultDto;
  onClose: () => void;
  onBalanceUpdated?: (newBalance: number) => void;
}) {
  const [stage, setStage] = React.useState<"burst" | "reveal">("burst");
  const [revealedIndices, setRevealedIndices] = React.useState<Set<number>>(() => new Set());
  const [legendaryFlash, setLegendaryFlash] = React.useState<OpenedCardDto | null>(null);
  const [soundMuted, setSoundMuted] = React.useState<boolean>(() => isLegendarySoundMuted());
  const [sortBestFirst, setSortBestFirst] = React.useState(false);
  const [recyclingBatch, setRecyclingBatch] = React.useState(false);
  const [recycleError, setRecycleError] = React.useState<string | null>(null);
  const [recycledSummary, setRecycledSummary] = React.useState<{
    cardsRecycled: number;
    coinsEarned: number;
    balanceAfter: number;
  } | null>(null);

  const isBulkOpening = opening.items.length > 5;

  // Count ALL duplicate copies pulled in this opening (safely capped by maxNewQty - 1 per card)
  const recyclableByCard = React.useMemo(() => {
    const dupCountMap = new Map<string, { qty: number; maxQty: number; unitCoins: number }>();
    for (const item of opening.items) {
      const unit = RECYCLE_VALUE_BY_RARITY[item.card.rarityCode] ?? 10;
      const prev = dupCountMap.get(item.card.id);
      const addedDup = !item.wasNewDiscovery ? 1 : 0;
      dupCountMap.set(item.card.id, {
        qty: (prev?.qty ?? 0) + addedDup,
        maxQty: Math.max(prev?.maxQty ?? 0, item.newQuantity),
        unitCoins: unit,
      });
    }
    const result = new Map<string, { qty: number; unitCoins: number }>();
    for (const [cardId, info] of dupCountMap.entries()) {
      const safeQty = Math.min(info.qty, Math.max(0, info.maxQty - 1));
      if (safeQty > 0) {
        result.set(cardId, { qty: safeQty, unitCoins: info.unitCoins });
      }
    }
    return result;
  }, [opening.items]);

  const totalRecyclableCount = Array.from(recyclableByCard.values()).reduce(
    (sum, v) => sum + v.qty,
    0,
  );
  const totalRecyclableCoins = Array.from(recyclableByCard.values()).reduce(
    (sum, v) => sum + v.qty * v.unitCoins,
    0,
  );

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

  async function handleRecycleOpenedDuplicates() {
    if (recyclingBatch || recycledSummary || totalRecyclableCount === 0) return;
    setRecyclingBatch(true);
    setRecycleError(null);
    try {
      let cardsRecycled = 0;
      let coinsEarned = 0;
      let latestBalance = opening.balanceAfter;

      for (const [cardId, info] of recyclableByCard.entries()) {
        const res = await fetch("/api/v1/inventory/recycle", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            mode: "single",
            cardId,
            quantity: info.qty,
          }),
        });
        const json = (await res.json()) as {
          data?: { cardsRecycled: number; coinsEarned: number; balanceAfter: number };
          error?: { message?: string };
        };
        if (!res.ok || !json.data) {
          throw new Error(json.error?.message ?? "No se pudieron reciclar todos los duplicados.");
        }
        cardsRecycled += json.data.cardsRecycled;
        coinsEarned += json.data.coinsEarned;
        latestBalance = json.data.balanceAfter;
      }

      if (cardsRecycled > 0) {
        setRecycledSummary({
          cardsRecycled,
          coinsEarned,
          balanceAfter: latestBalance,
        });
        onBalanceUpdated?.(latestBalance);
      }
    } catch (err) {
      setRecycleError(
        err instanceof Error ? err.message : "Error inesperado al reciclar duplicados.",
      );
    } finally {
      setRecyclingBatch(false);
    }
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
    const timer = window.setTimeout(() => {
      setStage("reveal");
    }, 950);
    return () => window.clearTimeout(timer);
  }, [opening.openingId]);

  const allRevealed = revealedIndices.size === opening.items.length;
  const newCount = opening.items.filter((i) => i.wasNewDiscovery).length;
  const duplicateCount = opening.items.length - newCount;
  const legendaryCount = opening.items.filter((i) => i.card.rarityCode === "LEGENDARY").length;
  const epicCount = opening.items.filter((i) => i.card.rarityCode === "EPIC").length;
  const rareCount = opening.items.filter((i) => i.card.rarityCode === "RARE").length;

  function revealCard(item: OpenedCardDto) {
    if (revealedIndices.has(item.slotIndex)) return;
    setRevealedIndices((prev) => {
      const next = new Set(prev);
      next.add(item.slotIndex);
      return next;
    });
    if (item.card.rarityCode === "LEGENDARY") {
      playLegendaryRewardSound();
      setLegendaryFlash(item);
      window.setTimeout(() => {
        setLegendaryFlash((current) =>
          current?.slotIndex === item.slotIndex ? null : current,
        );
      }, 2400);
    }
  }

  function revealAll() {
    const unrevealedLeg = opening.items.find(
      (i) => i.card.rarityCode === "LEGENDARY" && !revealedIndices.has(i.slotIndex),
    );
    const all = new Set(opening.items.map((i) => i.slotIndex));
    setRevealedIndices(all);
    if (unrevealedLeg) {
      playLegendaryRewardSound();
      setLegendaryFlash(unrevealedLeg);
      window.setTimeout(() => setLegendaryFlash(null), 2400);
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
        "fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-obsidian/95 p-4 backdrop-blur-xl sm:p-8",
        isBulkOpening ? "justify-start" : "justify-center",
      )}
    >
      {/* Legendary Shockwave Overlay */}
      <AnimatePresence>
        {legendaryFlash ? (
          <motion.div
            key="legendary-burst"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.15 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-radial from-crimson-500/35 via-amber-500/15 to-transparent"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="flex flex-col items-center gap-2 rounded-xl border border-crimson-500/70 bg-obsidian/90 px-8 py-4 shadow-[0_0_60px_rgba(255,46,76,0.55)]"
            >
              <Crown className="h-8 w-8 text-amber-400" />
              <p className="font-display text-2xl font-black uppercase tracking-[0.2em] text-crimson-300">
                ¡Carta Legendaria!
              </p>
              <p className="font-display text-lg font-bold uppercase text-white">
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

        {/* Stage A: Pack Ignition & Burst */}
        {stage === "burst" ? (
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
                      sizes="360px"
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
                const isFullBleedArtwork =
                  item.card.categoryCode === "PLAYER_CARDS" ||
                  item.card.categoryCode === "MAPS" ||
                  item.card.categoryCode === "SPECIAL" ||
                  item.card.categoryCode === "GUN_BUDDIES" ||
                  item.card.categoryCode === "TITLES";

                return (
                  <motion.div
                    key={`${opening.openingId}-${item.slotIndex}`}
                    initial={{ opacity: 0, y: 24, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: isBulkOpening ? Math.min(idx * 0.025, 0.45) : idx * 0.08,
                      type: "spring",
                      stiffness: 260,
                      damping: 22,
                    }}
                    className={cn(
                      isBulkOpening
                        ? "w-[calc(50%-0.5rem)] sm:w-[180px] lg:w-[196px]"
                        : opening.items.length <= 3
                          ? "w-[calc(50%-0.5rem)] sm:w-[225px] lg:w-[250px]"
                          : "w-[calc(50%-0.5rem)] sm:w-[195px] lg:w-[205px]",
                    )}
                  >
                    {!isRevealed ? (
                      <motion.button
                        type="button"
                        whileHover={{ y: -6, scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => revealCard(item)}
                        className={cn(
                          "group relative flex aspect-[3/4.3] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 bg-gradient-to-b from-graphite-900 to-obsidian p-4 shadow-2xl cursor-pointer",
                          item.card.rarityCode === "LEGENDARY"
                            ? "border-crimson-500/85 shadow-[0_0_32px_rgba(255,46,76,0.45)]"
                            : item.card.rarityCode === "EPIC"
                              ? "border-purple-500/70 shadow-[0_0_24px_rgba(192,132,252,0.3)]"
                              : "border-white/20 hover:border-crimson-500/60",
                        )}
                      >
                        <div className="tactical-clip flex h-16 w-16 items-center justify-center border border-crimson-500/50 bg-obsidian font-display text-xl font-black text-white transition-transform group-hover:scale-110">
                          VC
                        </div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-crimson-300">
                          Pulsa para revelar
                        </span>
                        {item.wasGuaranteedSlot ? (
                          <Badge variant="crimson" className="text-[9px]">
                            Slot Garantizado
                          </Badge>
                        ) : null}
                      </motion.button>
                    ) : (
                      <motion.div
                        initial={{ rotateY: 90, opacity: 0.4, scale: 0.95 }}
                        animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                        transition={{ type: "spring", stiffness: 280, damping: 22 }}
                        className={cn(
                          "holo-sheen relative flex aspect-[3/4.3] w-full flex-col justify-between overflow-hidden rounded-xl border-2 bg-graphite-900 p-3.5 shadow-2xl",
                          rarityStyle.borderClass,
                        )}
                      >
                        <div
                          className={cn(
                            "pointer-events-none absolute inset-0 bg-gradient-to-b",
                            rarityStyle.glowClass,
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

                        <div
                          className={cn(
                            "relative z-10 my-2 flex flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-white/10 bg-obsidian/80",
                            isFullBleedArtwork ? "p-0" : "p-2.5",
                          )}
                        >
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
                          <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-crimson-400">
                            {item.card.categoryName}
                          </p>
                          <h3 className="truncate font-display text-sm font-bold uppercase text-white">
                            {item.card.name}
                          </h3>
                        </div>
                      </motion.div>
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
                      {(recycledSummary?.balanceAfter ?? opening.balanceAfter).toLocaleString("es-ES")} GC
                    </p>
                  </div>
                  {legendaryCount > 0 ? (
                    <Badge variant="legendary">
                      <Crown className="h-3.5 w-3.5" />
                      {legendaryCount} Legendaria{legendaryCount > 1 ? "s" : ""}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {totalRecyclableCount > 0 ? (
                    recycledSummary ? (
                      <Badge variant="uncommon" className="px-3 py-1.5 text-xs">
                        <Recycle className="h-3.5 w-3.5" />
                        Reciclados {recycledSummary.cardsRecycled} dup. (+{recycledSummary.coinsEarned} GC)
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={recyclingBatch}
                        onClick={handleRecycleOpenedDuplicates}
                      >
                        <Recycle className="h-4 w-4 text-amber-300" />
                        {recyclingBatch
                          ? "Reciclando..."
                          : `Reciclar ${totalRecyclableCount} dup. (+${totalRecyclableCoins} GC)`}
                      </Button>
                    )
                  ) : null}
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
                {recycleError ? (
                  <p className="w-full text-xs text-crimson-300">{recycleError}</p>
                ) : null}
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
    </div>
  );
}
