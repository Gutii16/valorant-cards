"use client";

import { motion } from "framer-motion";
import { Copy, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getCardCurrencyInfo } from "@/modules/cards/domain/pricing";
import type { CardCatalogItem } from "@/modules/cards/domain/types";
import { CardArtwork } from "./card-artwork";
import { CATEGORY_VISUALS, RARITY_VISUALS } from "./card-visuals";

export interface CollectibleCardProps {
  card: CardCatalogItem;
  slotNumber?: number;
  locked?: boolean;
  quantity?: number;
  onSelect?: () => void;
}

export function CollectibleCard({
  card,
  slotNumber,
  locked = false,
  quantity = 0,
  onSelect,
}: CollectibleCardProps) {
  const rarityStyle = RARITY_VISUALS[card.rarity.code];
  const categoryStyle = CATEGORY_VISUALS[card.category.code];
  const CategoryIcon = categoryStyle.icon;
  const duplicates = Math.max(0, quantity - 1);
  const formattedSlot =
    slotNumber !== undefined ? `#${String(slotNumber).padStart(3, "0")}` : card.code;

  if (locked) {
    const hasLockedArtwork =
      card.category.code === "TITLES" ||
      (Boolean(card.frontImageUrl) && card.frontImageUrl !== "/placeholders/card-emblem.svg");

    return (
      <motion.button
        type="button"
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.98 }}
        onClick={onSelect}
        className={cn(
          "card-gpu card-tile-opt tactical-card-frame touch-manipulation group relative flex aspect-[3/4.25] w-full flex-col justify-between overflow-hidden border border-dashed bg-graphite-950/95 p-3.5 text-left transition-colors cursor-pointer",
          rarityStyle.ringClass,
          "hover:border-white/30",
        )}
      >
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-[0.18em] text-slate-500">
            {formattedSlot}
          </span>
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-slate-500">
            {card.rarity.name}
          </span>
        </div>

        {/* Blurred silhouette preview of the locked card + Lock badge */}
        <div className="relative my-2 flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/80">
          {hasLockedArtwork ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center scale-105 opacity-35 saturate-50 transition-opacity duration-300 group-hover:opacity-50">
              <CardArtwork
                src={card.frontImageUrl}
                alt="Carta bloqueada"
                categoryCode={card.category.code}
                rarityColorHex={card.rarity.colorHex}
                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 28vw, 22vw"
                variant="card"
              />
            </div>
          ) : null}
          <div className="pointer-events-none absolute inset-0 bg-obsidian/20" />
          <div className="relative z-10 flex flex-col items-center justify-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-obsidian/90 text-slate-300 shadow-lg transition-colors group-hover:border-crimson-500/50 group-hover:text-crimson-300">
              <Lock className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-white/10 bg-obsidian/90 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-300">
              Bloqueada
            </span>
          </div>
        </div>

        <div className="relative z-10 border-t border-white/8 pt-2.5">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {card.category.name}
          </p>
          <p className="mt-0.5 truncate font-display text-sm font-bold uppercase tracking-wide text-slate-400">
            ???
          </p>
        </div>
      </motion.button>
    );
  }

  const hasCustomArtwork =
    card.category.code === "TITLES" ||
    (Boolean(card.frontImageUrl) && card.frontImageUrl !== "/placeholders/card-emblem.svg");
  const currencyInfo = getCardCurrencyInfo({
    categoryCode: card.category.code,
    rarityCode: card.rarity.code,
    metadata: card.metadata,
  });

  return (
    <motion.button
      type="button"
      whileHover={{ y: -5, scale: 1.015 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 340, damping: 26 }}
      onClick={onSelect}
      className={cn(
        "card-gpu card-tile-opt tactical-card-frame touch-manipulation group relative flex aspect-[3/4.25] w-full flex-col justify-between overflow-hidden border-2 bg-gradient-to-b from-[#171923] to-[#0e1017] p-3.5 text-left shadow-xl transition-colors cursor-pointer",
        rarityStyle.borderClass,
        rarityStyle.holoClass,
      )}
    >
      <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b", rarityStyle.glowClass)} />
      {/* Tactical corner accent brackets */}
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

      {/* Top metadata bar */}
      <div className="relative z-10 flex items-center justify-between gap-1.5">
        <span className="font-mono text-[10px] tracking-[0.16em] text-slate-400">
          {formattedSlot}
        </span>
        <Badge variant={rarityStyle.badgeVariant} className="px-2 py-0.5 text-[10px]">
          {card.rarity.name}
        </Badge>
      </div>

      {/* Central Visual Artwork Frame */}
      <div className="card-art-grid relative z-10 my-2 flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/85 p-2.5">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${card.rarity.colorHex}, transparent 72%)`,
          }}
        />
        {hasCustomArtwork ? (
          <CardArtwork
            src={card.frontImageUrl}
            alt={card.name}
            categoryCode={card.category.code}
            rarityColorHex={card.rarity.colorHex}
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 28vw, 22vw"
            variant="card"
            hoverZoom
          />
        ) : (
          <div className="relative flex flex-col items-center justify-center gap-2">
            <div className="tactical-clip flex h-16 w-16 items-center justify-center border border-white/15 bg-graphite-900/90 shadow-inner">
              <CategoryIcon className={cn("h-7 w-7", categoryStyle.accentClass)} />
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
              {card.code}
            </span>
          </div>
        )}

        {currencyInfo ? (
          <div
            title={currencyInfo.obtainability}
            className={cn(
              "absolute bottom-2 left-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ring-1 backdrop-blur-sm",
              currencyInfo.currency === "VP"
                ? "bg-crimson-950/90 text-crimson-200 ring-crimson-500/45"
                : currencyInfo.currency === "KC"
                  ? "bg-sky-950/90 text-sky-200 ring-sky-400/45"
                  : "bg-amber-950/90 text-amber-200 ring-amber-400/50",
            )}
          >
            {currencyInfo.label}
          </div>
        ) : null}

        {quantity > 0 ? (
          <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded bg-obsidian/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white ring-1 ring-white/15">
            {duplicates > 0 ? (
              <>
                <Copy className="h-2.5 w-2.5 text-crimson-400" />
                <span>x{quantity}</span>
              </>
            ) : (
              <span>x1</span>
            )}
          </div>
        ) : null}
      </div>

      {/* Bottom identity bar */}
      <div className="relative z-10 border-t border-white/10 pt-2.5">
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
          <span className="truncate text-crimson-400">{card.category.name}</span>
          <span className={cn("shrink-0 font-mono text-[10px] tracking-tighter", rarityStyle.starColorClass)}>
            {rarityStyle.stars}
          </span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <h3 className="truncate font-display text-sm font-bold uppercase tracking-wide text-white sm:text-base">
            {card.name}
          </h3>
          <span className="shrink-0 font-mono text-[9px] text-slate-500">{card.season}</span>
        </div>
      </div>
    </motion.button>
  );
}
