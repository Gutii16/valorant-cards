import { Crown, Gem, Heart, Shield, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export const COMMUNITY_BADGES = [
  "FOLLOWER",
  "SUBSCRIBER",
  "VIP",
  "MOD",
  "BROADCASTER",
] as const;

export type CommunityBadgeCode = (typeof COMMUNITY_BADGES)[number];

export const COMMUNITY_BADGE_META: Record<
  CommunityBadgeCode,
  {
    label: string;
    shortLabel: string;
    className: string;
    icon: typeof Heart;
  }
> = {
  BROADCASTER: {
    label: "Streamer",
    shortLabel: "CREATOR",
    className:
      "border-crimson-500/60 bg-crimson-500/20 text-crimson-200 shadow-[0_0_12px_rgba(255,46,76,0.2)]",
    icon: Crown,
  },
  MOD: {
    label: "Moderador",
    shortLabel: "MOD",
    className: "border-emerald-500/55 bg-emerald-500/15 text-emerald-300",
    icon: Shield,
  },
  VIP: {
    label: "VIP",
    shortLabel: "VIP",
    className: "border-fuchsia-500/55 bg-fuchsia-500/15 text-fuchsia-300",
    icon: Gem,
  },
  SUBSCRIBER: {
    label: "Suscriptor",
    shortLabel: "SUB",
    className: "border-purple-500/55 bg-purple-500/15 text-purple-200",
    icon: Star,
  },
  FOLLOWER: {
    label: "Follower",
    shortLabel: "FOLLOWER",
    className: "border-sky-500/35 bg-sky-500/10 text-sky-300",
    icon: Heart,
  },
};

export function normalizeCommunityBadge(value: string | null | undefined): CommunityBadgeCode {
  const upper = (value ?? "").trim().toUpperCase();
  if (
    upper === "BROADCASTER" ||
    upper === "MOD" ||
    upper === "VIP" ||
    upper === "SUBSCRIBER" ||
    upper === "FOLLOWER"
  ) {
    return upper;
  }
  return "FOLLOWER";
}

export function CommunityRoleBadge({
  badge,
  compact = false,
  className,
}: {
  badge?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const code = normalizeCommunityBadge(badge);
  const meta = COMMUNITY_BADGE_META[code];
  const Icon = meta.icon;

  return (
    <span
      title={`Rango en GutaCrew: ${meta.label}`}
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
        meta.className,
        className,
      )}
    >
      <Icon className="h-2.5 w-2.5 shrink-0" />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}
