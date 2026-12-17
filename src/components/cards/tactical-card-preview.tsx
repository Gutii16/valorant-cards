"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type PreviewRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

const RARITY_STYLES: Record<
  PreviewRarity,
  { border: string; glow: string; label: string; odds: string }
> = {
  common: {
    border: "border-slate-500/35",
    glow: "from-slate-500/15 via-transparent to-transparent",
    label: "Común",
    odds: "50%",
  },
  uncommon: {
    border: "border-emerald-500/40",
    glow: "from-emerald-500/20 via-transparent to-transparent",
    label: "Poco Común",
    odds: "25%",
  },
  rare: {
    border: "border-sky-500/45",
    glow: "from-sky-500/20 via-transparent to-transparent",
    label: "Rara",
    odds: "15%",
  },
  epic: {
    border: "border-purple-500/50",
    glow: "from-purple-500/25 via-transparent to-transparent",
    label: "Épica",
    odds: "8%",
  },
  legendary: {
    border: "border-crimson-500/80",
    glow: "from-crimson-500/35 via-amber-500/10 to-transparent",
    label: "Legendaria",
    odds: "2%",
  },
};

export function TacticalCardPreview({
  code,
  name,
  category,
  rarity,
  season = "V26",
  imageUrl,
  fullBleed = false,
}: {
  code: string;
  name: string;
  category: string;
  rarity: PreviewRarity;
  season?: string;
  imageUrl?: string;
  fullBleed?: boolean;
}) {
  const style = RARITY_STYLES[rarity];

  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className={cn(
        "holo-sheen group relative flex aspect-[3/4.2] flex-col justify-between overflow-hidden rounded-xl border bg-graphite-900 p-4 shadow-2xl",
        style.border,
      )}
    >
      <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b", style.glow)} />

      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono text-[10px] tracking-[0.2em] text-slate-400">{code}</span>
        <Badge variant={rarity}>{style.label}</Badge>
      </div>

      {/* Card Artwork Frame */}
      <div
        className={cn(
          "relative z-10 my-2.5 flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/80",
          fullBleed ? "p-0" : "p-2",
        )}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            unoptimized={imageUrl.startsWith("https://media.valorant-api.com/")}
            sizes="(max-width: 640px) 45vw, 22vw"
            className={cn(
              "transition-transform duration-300 group-hover:scale-105",
              fullBleed
                ? "object-cover object-top"
                : "object-contain p-2 drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]",
            )}
          />
        ) : (
          <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-white/10 bg-obsidian/70">
            <div className="absolute inset-2 rotate-45 rounded-sm border border-crimson-500/30 transition-transform duration-500 group-hover:rotate-90" />
            <div className="tactical-clip flex h-14 w-14 items-center justify-center bg-gradient-to-br from-white/15 to-white/5 text-center font-display text-lg font-black tracking-widest text-white">
              {name.slice(0, 2).toUpperCase()}
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10 border-t border-white/10 pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson-400">
          {category} {"//"} {season}
        </p>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <h3 className="truncate font-display text-base font-bold uppercase tracking-wide text-white">
            {name}
          </h3>
          <span className="font-mono text-[11px] text-slate-400">{style.odds}</span>
        </div>
      </div>
    </motion.div>
  );
}
