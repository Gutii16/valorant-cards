"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { CardCategoryCode } from "@/modules/cards/domain/rarities";

export interface CardArtworkProps {
  src: string;
  alt: string;
  categoryCode: CardCategoryCode | string;
  rarityColorHex: string;
  sizes?: string;
  variant?: "card" | "modal" | "overlay";
  hoverZoom?: boolean;
}

/**
 * Category-aware HD artwork stage:
 * - PLAYER_CARDS / SPECIAL / MAPS: full-bleed HD framing
 * - GUN_BUDDIES: Riot's official buddy textures are native 128x128 PNGs.
 *   Rendering them inside a vector Tactical Charm Vitrine capped at native 1:1
 *   resolution avoids 2x bilinear stretching blur and keeps edges razor sharp.
 * - AGENTS / WEAPONS / WEAPON_SKINS / SPRAYS / RANKS: crisp contained HD render.
 */
export function CardArtwork({
  src,
  alt,
  categoryCode,
  rarityColorHex,
  sizes = "(max-width: 640px) 45vw, (max-width: 1024px) 28vw, 22vw",
  variant = "card",
  hoverZoom = false,
}: CardArtworkProps) {
  const gradientId = React.useId();
  const isValorantCdn = src.startsWith("https://media.valorant-api.com/");
  const isSvgAsset = src.endsWith(".svg");
  const isNative128Asset =
    categoryCode === "GUN_BUDDIES" ||
    (categoryCode === "SPRAYS" && src.endsWith("/displayicon.png"));
  const isFullBleed =
    categoryCode === "PLAYER_CARDS" || categoryCode === "MAPS" || categoryCode === "SPECIAL";

  if (categoryCode === "TITLES") {
    const cleanTitle = alt.replace(/^Título\s+/i, "").trim();
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-graphite-900 via-obsidian to-obsidian p-4 text-center">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${rarityColorHex}, transparent 70%)`,
          }}
        />
        <div className="relative z-10 flex w-full flex-col items-center gap-2 rounded-lg border border-white/15 bg-obsidian/90 px-3 py-4 shadow-inner">
          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.26em] text-slate-400">
            TÍTULO DE JUGADOR
          </span>
          <div
            className="h-[1px] w-14 opacity-70"
            style={{ backgroundColor: rarityColorHex }}
          />
          <p className="line-clamp-3 font-display text-sm font-black uppercase tracking-[0.14em] text-white sm:text-base">
            « {cleanTitle} »
          </p>
          <div
            className="h-[1px] w-14 opacity-70"
            style={{ backgroundColor: rarityColorHex }}
          />
        </div>
      </div>
    );
  }

  if (isNative128Asset) {
    const isLarge = variant === "modal" || variant === "overlay";
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-graphite-900/90 via-obsidian to-obsidian">
        {/* Crisp vector tactical showcase rings & crosshair ticks */}
        <svg
          viewBox="0 0 200 220"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={gradientId} cx="50%" cy="46%" r="48%">
              <stop offset="0%" stopColor={rarityColorHex} stopOpacity="0.32" />
              <stop offset="65%" stopColor={rarityColorHex} stopOpacity="0.06" />
              <stop offset="100%" stopColor="#090a0d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="200" height="220" fill={`url(#${gradientId})`} />
          {/* Outer dashed precision ring */}
          <circle
            cx="100"
            cy="112"
            r="74"
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          {/* Inner metallic vitrine ring */}
          <circle
            cx="100"
            cy="112"
            r="58"
            fill="rgba(12,14,20,0.65)"
            stroke={rarityColorHex}
            strokeOpacity="0.45"
            strokeWidth="1.25"
          />
          {/* Tactical crosshair ticks */}
          <path
            d="M100 28 V42 M100 182 V194 M18 112 H30 M170 112 H182"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.2"
          />
          {/* Metallic charm top hanger clasp */}
          <path
            d="M94 38 L100 26 L106 38 M100 38 V52"
            fill="none"
            stroke="rgba(226,232,240,0.45)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle floor reflection ellipse */}
          <ellipse cx="100" cy="172" rx="34" ry="6" fill="rgba(0,0,0,0.65)" />
        </svg>

        {/* Native 1:1 128px crisp gun buddy icon (never upscaled past native pixels) */}
        <div
          className={cn(
            "relative z-10 flex items-center justify-center transition-transform duration-300",
            hoverZoom && "group-hover:scale-105",
            isLarge ? "h-[124px] w-[124px]" : "h-[96px] w-[96px] sm:h-[112px] sm:w-[112px]",
          )}
        >
          <Image
            src={src}
            alt={alt}
            width={128}
            height={128}
            unoptimized={isValorantCdn}
            className="h-full w-full object-contain contrast-[1.06] saturate-[1.1] drop-shadow-[0_10px_16px_rgba(0,0,0,0.85)]"
          />
        </div>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized={isValorantCdn || isSvgAsset}
      sizes={sizes}
      className={cn(
        hoverZoom && "transition-transform duration-300 group-hover:scale-105",
        isFullBleed
          ? categoryCode === "MAPS"
            ? "object-cover object-center"
            : "object-cover object-top"
          : variant === "overlay"
            ? "object-contain p-3 drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]"
            : "object-contain p-2 drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]",
      )}
    />
  );
}
