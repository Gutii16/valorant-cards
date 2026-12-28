"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-base",
  lg: "h-16 w-16 text-2xl",
  xl: "h-20 w-20 text-3xl",
} as const;

const SIZE_PX = {
  xs: 24,
  sm: 36,
  md: 48,
  lg: 64,
  xl: 80,
} as const;

const AVATAR_THEMES = [
  {
    bg: "from-crimson-500/90 via-crimson-900 to-[#14060b]",
    border: "border-crimson-400/60",
    glow: "shadow-[0_0_18px_rgba(255,46,76,0.28)]",
    text: "text-white drop-shadow-[0_1px_6px_rgba(255,46,76,0.55)]",
  },
  {
    bg: "from-purple-500/90 via-purple-950 to-[#10061a]",
    border: "border-purple-400/60",
    glow: "shadow-[0_0_18px_rgba(168,85,247,0.28)]",
    text: "text-purple-50 drop-shadow-[0_1px_6px_rgba(168,85,247,0.55)]",
  },
  {
    bg: "from-sky-500/90 via-sky-950 to-[#06121f]",
    border: "border-sky-400/60",
    glow: "shadow-[0_0_18px_rgba(56,189,248,0.28)]",
    text: "text-sky-50 drop-shadow-[0_1px_6px_rgba(56,189,248,0.55)]",
  },
  {
    bg: "from-emerald-500/85 via-emerald-950 to-[#061712]",
    border: "border-emerald-400/60",
    glow: "shadow-[0_0_18px_rgba(52,211,153,0.26)]",
    text: "text-emerald-50 drop-shadow-[0_1px_6px_rgba(52,211,153,0.5)]",
  },
  {
    bg: "from-amber-500/85 via-amber-950 to-[#1a1005]",
    border: "border-amber-400/60",
    glow: "shadow-[0_0_18px_rgba(251,191,36,0.26)]",
    text: "text-amber-50 drop-shadow-[0_1px_6px_rgba(251,191,36,0.5)]",
  },
  {
    bg: "from-rose-500/85 via-rose-950 to-[#19060e]",
    border: "border-rose-400/60",
    glow: "shadow-[0_0_18px_rgba(244,63,94,0.28)]",
    text: "text-rose-50 drop-shadow-[0_1px_6px_rgba(244,63,94,0.55)]",
  },
] as const;

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getInitials(displayName: string): string {
  const clean = displayName.trim();
  if (!clean) return "GT";
  // Split on separators (_, -, ., space)
  const parts = clean.split(/[_\-.\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  // Check for camelCase / PascalCase boundaries (e.g., SofCheese3 -> SC)
  const upperMatches = clean.match(/[A-Z]/g);
  if (upperMatches && upperMatches.length >= 2) {
    return `${upperMatches[0]}${upperMatches[1]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function TwitchAvatar({
  avatarUrl,
  displayName,
  size = "lg",
  className,
}: {
  avatarUrl: string | null | undefined;
  displayName: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const validUrl =
    !failed &&
    typeof avatarUrl === "string" &&
    (avatarUrl.startsWith("https://") || avatarUrl.startsWith("http://"));

  const theme = AVATAR_THEMES[hashName(displayName.toLowerCase()) % AVATAR_THEMES.length]!;
  const initials = getInitials(displayName);

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl border bg-gradient-to-br",
        validUrl
          ? "border-purple-500/45 from-graphite-800 to-obsidian shadow-[0_0_20px_rgba(168,85,247,0.22)]"
          : cn(theme.border, theme.bg, theme.glow),
        SIZE_CLASSES[size],
        className,
      )}
    >
      {validUrl ? (
        <Image
          src={avatarUrl}
          alt={`Avatar de Twitch de ${displayName}`}
          width={SIZE_PX[size]}
          height={SIZE_PX[size]}
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className={cn(
            "relative flex h-full w-full items-center justify-center font-display font-black tracking-wider",
            theme.text,
          )}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.18)_0%,transparent_52%,rgba(0,0,0,0.28)_100%)]"
          />
          <span className="relative z-10">{initials}</span>
        </div>
      )}
    </div>
  );
}
