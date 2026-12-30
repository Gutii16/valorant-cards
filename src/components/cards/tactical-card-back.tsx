"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

export type CardBackTone = "NEUTRAL" | "RARE" | "EPIC" | "LEGENDARY";

const BACK_THEMES: Record<
  CardBackTone,
  {
    hex: string;
    hex2: string;
    glow: string;
    ring: string;
    pillBg: string;
    bg: string;
    stars: string;
    sideLabel: string;
  }
> = {
  NEUTRAL: {
    hex: "#94a3b8",
    hex2: "#cbd5e1",
    glow: "rgba(148,163,184,0.32)",
    ring: "rgba(148,163,184,0.65)",
    pillBg: "rgba(148,163,184,0.14)",
    bg: "linear-gradient(150deg, #1e222e 0%, #12151e 55%, #090b10 100%)",
    stars: "✦✦✦✦✦",
    sideLabel: "GUTACREW",
  },
  RARE: {
    hex: "#38bdf8",
    hex2: "#7dd3fc",
    glow: "rgba(56,189,248,0.48)",
    ring: "rgba(56,189,248,0.9)",
    pillBg: "rgba(56,189,248,0.18)",
    bg: "linear-gradient(150deg, #082442 0%, #0a162b 55%, #050b16 100%)",
    stars: "★★★☆☆",
    sideLabel: "RARA",
  },
  EPIC: {
    hex: "#c084fc",
    hex2: "#e879f9",
    glow: "rgba(192,132,252,0.52)",
    ring: "rgba(192,132,252,0.92)",
    pillBg: "rgba(192,132,252,0.2)",
    bg: "linear-gradient(150deg, #2d104b 0%, #190a2d 55%, #0c0517 100%)",
    stars: "★★★★☆",
    sideLabel: "ÉPICA",
  },
  LEGENDARY: {
    hex: "#fbbf24",
    hex2: "#ff2e4c",
    glow: "rgba(255,46,76,0.58)",
    ring: "rgba(251,191,36,0.95)",
    pillBg: "rgba(251,191,36,0.22)",
    bg: "linear-gradient(150deg, #3c0a18 0%, #230912 48%, #100409 100%)",
    stars: "★★★★★",
    sideLabel: "LEGENDARIA",
  },
};

export function TacticalCardBackSurface({
  tone = "NEUTRAL",
  compact = false,
  title,
  subtitle,
  plateText,
  pulse = false,
  idSuffix = "back",
  extraFooter,
}: {
  tone?: CardBackTone;
  compact?: boolean;
  title: string;
  subtitle?: string;
  plateText?: string;
  pulse?: boolean;
  idSuffix?: string;
  extraFooter?: React.ReactNode;
}) {
  const theme = BACK_THEMES[tone];
  const gradId = `sun-back-${idSuffix.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <div
      style={{
        background: theme.bg,
        borderColor: theme.ring,
        boxShadow: `0 14px 36px -12px ${theme.glow}`,
      }}
      className={cn(
        "tactical-card-frame relative flex h-full w-full flex-col justify-between overflow-hidden border-2 text-center",
        compact ? "p-2.5" : "p-3.5",
      )}
    >
      {/* Carbon lines */}
      <div className="card-carbon-lines pointer-events-none absolute inset-0" />
      {/* Vertical energy pillar */}
      <div
        className={cn(
          "pointer-events-none absolute inset-y-0 left-1/2 w-20 -translate-x-1/2 opacity-45",
          pulse && "animate-pulse",
        )}
        style={{
          background: `linear-gradient(90deg, transparent, ${theme.glow}, transparent)`,
        }}
      />
      {/* Geometric Sunburst & Diamond SVG */}
      <svg
        viewBox="0 0 300 420"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      >
        <defs>
          <radialGradient id={gradId} cx="50%" cy="48%" r="55%">
            <stop offset="0%" stopColor={theme.hex} stopOpacity="0.38" />
            <stop offset="55%" stopColor={theme.hex2} stopOpacity="0.1" />
            <stop offset="100%" stopColor={theme.hex} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="300" height="420" fill={`url(#${gradId})`} />
        <g stroke={theme.hex} strokeOpacity="0.22" strokeWidth="1">
          <line x1="150" y1="200" x2="150" y2="12" />
          <line x1="150" y1="200" x2="150" y2="408" />
          <line x1="150" y1="200" x2="12" y2="200" />
          <line x1="150" y1="200" x2="288" y2="200" />
          <line x1="150" y1="200" x2="24" y2="46" />
          <line x1="150" y1="200" x2="276" y2="46" />
          <line x1="150" y1="200" x2="24" y2="354" />
          <line x1="150" y1="200" x2="276" y2="354" />
          <polygon
            points="150,52 248,200 150,348 52,200"
            fill="none"
            stroke={theme.hex2}
            strokeOpacity="0.3"
            strokeWidth="1.3"
          />
        </g>
      </svg>

      {/* Corner accent brackets */}
      <span
        className="pointer-events-none absolute top-1.5 left-1.5 z-20 h-3 w-3 border-t-2 border-l-2"
        style={{ borderColor: theme.hex }}
      />
      <span
        className="pointer-events-none absolute top-1.5 right-1.5 z-20 h-3 w-3 border-t-2 border-r-2"
        style={{ borderColor: theme.hex }}
      />
      <span
        className="pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-3 w-3 border-b-2 border-l-2"
        style={{ borderColor: theme.hex }}
      />
      <span
        className="pointer-events-none absolute right-1.5 bottom-1.5 z-20 h-3 w-3 border-r-2 border-b-2"
        style={{ borderColor: theme.hex }}
      />

      {/* Side vertical labels (hidden on ultra-compact cards) */}
      {!compact ? (
        <>
          <span
            className="card-vertical-label pointer-events-none absolute top-1/2 left-1 z-10 -translate-y-1/2 font-mono text-[8px] uppercase tracking-[0.24em] opacity-45"
            style={{ color: theme.hex }}
          >
            {"// "}
            {theme.sideLabel}
          </span>
          <span
            className="card-vertical-label pointer-events-none absolute top-1/2 right-1 z-10 -translate-y-1/2 rotate-180 font-mono text-[8px] uppercase tracking-[0.24em] opacity-45"
            style={{ color: theme.hex }}
          >
            GUTACREW {"//"} V26
          </span>
        </>
      ) : null}

      {/* Top micro bar */}
      <div className="relative z-10 flex items-center justify-between px-1.5 font-mono text-[9px] text-white/65">
        <span>V26</span>
        <span style={{ color: theme.hex }}>{theme.stars}</span>
      </div>

      {/* Center Circular Double-Ring Medallion */}
      <div className="relative z-10 my-auto flex flex-col items-center gap-2">
        <div
          className={cn(
            "relative flex items-center justify-center rounded-full border-2 p-0.5 transition-transform duration-300 group-hover:scale-105",
            compact ? "h-16 w-16" : "h-20 w-20",
          )}
          style={{
            borderColor: theme.hex,
            boxShadow: `0 0 24px ${theme.glow}`,
          }}
        >
          <div className="h-full w-full overflow-hidden rounded-full border border-white/20 bg-black">
            <Image
              src="/logo.png"
              alt="GutaCrew Cards"
              width={80}
              height={80}
              className="h-full w-full scale-105 object-cover"
            />
          </div>
        </div>
        <div className="flex flex-col items-center gap-0.5">
          <span
            className={cn(
              "font-display font-black uppercase tracking-[0.18em] text-white/95",
              compact ? "text-[9px]" : "text-[11px]",
              pulse && "animate-pulse",
            )}
            style={pulse ? { color: theme.hex2 } : undefined}
          >
            {title}
          </span>
          {subtitle ? (
            <span
              className={cn(
                "font-mono text-[8px] font-bold uppercase tracking-[0.2em]",
                pulse ? "animate-pulse" : "text-slate-300",
              )}
              style={pulse ? { color: theme.hex } : undefined}
            >
              {subtitle}
            </span>
          ) : null}
        </div>
      </div>

      {/* Bottom Rarity Plate */}
      {plateText ? (
        <div
          className="relative z-10 mx-1 rounded-md border px-2 py-1"
          style={{
            borderColor: theme.ring,
            background: `linear-gradient(90deg, ${theme.pillBg}, rgba(10,12,18,0.85), ${theme.pillBg})`,
          }}
        >
          <div
            className="truncate font-mono text-[9px] font-black uppercase tracking-[0.18em]"
            style={{ color: theme.hex2 }}
          >
            {plateText}
          </div>
        </div>
      ) : null}

      {extraFooter}
    </div>
  );
}
