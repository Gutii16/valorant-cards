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
 * Unified artwork stage so every collection shares the exact same clean dark-obsidian
 * framing (matching the weapon skin card look): centered `object-contain` artwork with
 * consistent padding, soft drop-shadow, and zero per-category crosshair/frame clutter.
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
          ? "object-contain p-3 drop-shadow-[0_10px_24px_rgba(0,0,0,0.8)]"
          : "object-contain p-2 drop-shadow-[0_8px_18px_rgba(0,0,0,0.72)]",
      )}
    />
  );
}
