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
 * Unified crisp-HD artwork stage across all collections:
 * - Same clean dark-obsidian card frame for every category (no per-category SVG clutter).
 * - Native 128x128 assets (GUN_BUDDIES & 7 icon-only SPRAYS) are capped at 1:1 native pixel
 *   size so the browser never bilinear-stretches them blurry.
 * - MAPS (1920x1080) & PLAYER_CARDS (268x640) fill the inner stage cleanly with rounded corners.
 * - AGENTS, WEAPON_SKINS, WEAPONS, SPRAYS (512px), RANKS (256px), FLEX (512px): crisp contained HD.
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
  const isValorantCdn = src.startsWith("https://media.valorant-api.com/");
  const isSvgAsset = src.endsWith(".svg");
  const isLocalFlex = src.startsWith("/flex/");
  const isNative128Asset =
    categoryCode === "GUN_BUDDIES" ||
    (categoryCode === "SPRAYS" && src.endsWith("/displayicon.png"));
  const isFlexAsset = categoryCode === "FLEX";
  const isRankAsset = categoryCode === "RANKS";
  const isFramedCover = categoryCode === "MAPS" || categoryCode === "PLAYER_CARDS";

  if (categoryCode === "TITLES") {
    const cleanTitle = alt.replace(/^Título\s+/i, "").trim();
    return (
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-3 py-4 text-center">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.24em] text-slate-400">
          TÍTULO DE JUGADOR
        </span>
        <div
          className="my-2.5 h-[1px] w-12 opacity-70"
          style={{ backgroundColor: rarityColorHex }}
        />
        <p className="line-clamp-3 font-display text-sm font-black uppercase tracking-[0.12em] text-white sm:text-base">
          « {cleanTitle} »
        </p>
        <div
          className="mt-2.5 h-[1px] w-12 opacity-70"
          style={{ backgroundColor: rarityColorHex }}
        />
      </div>
    );
  }

  if (isNative128Asset) {
    return (
      <div className="absolute inset-0 z-10 flex items-center justify-center">
        <div
          className={cn(
            "relative flex items-center justify-center transition-transform duration-300",
            hoverZoom && "group-hover:scale-105",
            variant === "overlay" ? "h-[128px] w-[128px]" : "h-[112px] w-[112px] sm:h-[124px] sm:w-[124px]",
          )}
        >
          <Image
            src={src}
            alt={alt}
            width={128}
            height={128}
            unoptimized={isValorantCdn}
            className="h-full w-full object-contain contrast-[1.06] saturate-[1.08] drop-shadow-[0_10px_18px_rgba(0,0,0,0.82)]"
          />
        </div>
      </div>
    );
  }

  if (isFlexAsset) {
    return (
      <div className="absolute inset-0 z-10 flex items-center justify-center pb-3">
        <div
          className={cn(
            "relative flex items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-graphite-950/85 p-1.5 shadow-[0_10px_24px_rgba(0,0,0,0.78)] transition-transform duration-300",
            hoverZoom && "group-hover:scale-105",
            variant === "overlay"
              ? "h-[156px] w-[156px]"
              : "h-[118px] w-[118px] sm:h-[132px] sm:w-[132px]",
          )}
        >
          <Image
            src={src}
            alt={alt}
            width={512}
            height={512}
            unoptimized={isValorantCdn || isLocalFlex}
            className="h-full w-full rounded-lg object-contain contrast-[1.04] saturate-[1.06]"
          />
        </div>
      </div>
    );
  }

  if (isRankAsset) {
    return (
      <div className="absolute inset-0 z-10 flex items-center justify-center">
        <div
          className={cn(
            "relative flex items-center justify-center transition-transform duration-300",
            hoverZoom && "group-hover:scale-105",
            variant === "overlay" ? "h-[168px] w-[168px]" : "h-[132px] w-[132px] sm:h-[148px] sm:w-[148px]",
          )}
        >
          <Image
            src={src}
            alt={alt}
            width={256}
            height={256}
            unoptimized={isValorantCdn}
            className="h-full w-full object-contain contrast-[1.05] saturate-[1.06] drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]"
          />
        </div>
      </div>
    );
  }

  if (isFramedCover) {
    return (
      <div
        className={cn(
          "absolute overflow-hidden rounded-md",
          variant === "overlay" ? "inset-0" : "inset-2",
        )}
      >
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized={isValorantCdn || isSvgAsset}
          sizes={sizes}
          className={cn(
            "object-cover contrast-[1.04] saturate-[1.06]",
            categoryCode === "MAPS" ? "object-center" : "object-top",
            hoverZoom && "transition-transform duration-300 group-hover:scale-105",
          )}
        />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized={isValorantCdn || isSvgAsset || isLocalFlex}
      sizes={sizes}
      className={cn(
        hoverZoom && "transition-transform duration-300 group-hover:scale-105",
        variant === "overlay"
          ? "object-contain p-3 contrast-[1.03] drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]"
          : "object-contain p-2 contrast-[1.03] drop-shadow-[0_8px_18px_rgba(0,0,0,0.72)]",
      )}
    />
  );
}
