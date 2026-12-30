import {
  Crosshair,
  Crown,
  Gem,
  IdCard,
  Map as MapIcon,
  Shield,
  Sparkles,
  SprayCan,
  Tag,
  UserCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";

export const CATEGORY_VISUALS: Record<
  CardCategoryCode,
  { icon: LucideIcon; shortLabel: string; accentClass: string }
> = {
  AGENTS: { icon: UserCheck, shortLabel: "Agente", accentClass: "text-crimson-400" },
  WEAPONS: { icon: Crosshair, shortLabel: "Arma", accentClass: "text-slate-200" },
  WEAPON_SKINS: { icon: Sparkles, shortLabel: "Skin", accentClass: "text-amber-300" },
  MAPS: { icon: MapIcon, shortLabel: "Mapa", accentClass: "text-sky-300" },
  PLAYER_CARDS: { icon: IdCard, shortLabel: "Tarjeta", accentClass: "text-indigo-300" },
  SPRAYS: { icon: SprayCan, shortLabel: "Spray", accentClass: "text-emerald-300" },
  GUN_BUDDIES: { icon: Gem, shortLabel: "Buddy", accentClass: "text-purple-300" },
  RANKS: { icon: Shield, shortLabel: "Rango", accentClass: "text-rose-300" },
  SPECIAL: { icon: Crown, shortLabel: "Especial", accentClass: "text-crimson-300" },
  TITLES: { icon: Tag, shortLabel: "Título", accentClass: "text-cyan-300" },
  FLEX: { icon: Zap, shortLabel: "Flex", accentClass: "text-fuchsia-300" },
};

export const RARITY_VISUALS: Record<
  RarityCode,
  {
    badgeVariant: "common" | "uncommon" | "rare" | "epic" | "legendary";
    borderClass: string;
    glowClass: string;
    ringClass: string;
    holoClass: string;
    cornerBorderClass: string;
    starColorClass: string;
    stars: string;
  }
> = {
  COMMON: {
    badgeVariant: "common",
    borderClass: "border-slate-400/50 hover:border-slate-300/80",
    glowClass: "from-slate-500/15 via-transparent to-transparent",
    ringClass: "border-slate-500/25",
    holoClass: "holo-sheen",
    cornerBorderClass: "border-slate-400/75",
    starColorClass: "text-slate-400",
    stars: "★☆☆☆☆",
  },
  UNCOMMON: {
    badgeVariant: "uncommon",
    borderClass: "border-emerald-400/60 hover:border-emerald-300/90",
    glowClass: "from-emerald-500/20 via-transparent to-transparent",
    ringClass: "border-emerald-500/35",
    holoClass: "holo-sheen",
    cornerBorderClass: "border-emerald-400/80",
    starColorClass: "text-emerald-400",
    stars: "★★☆☆☆",
  },
  RARE: {
    badgeVariant: "rare",
    borderClass: "border-sky-400/65 hover:border-sky-300/95",
    glowClass: "from-sky-500/25 via-transparent to-transparent",
    ringClass: "border-sky-500/40",
    holoClass: "holo-sheen",
    cornerBorderClass: "border-sky-400/85",
    starColorClass: "text-sky-400",
    stars: "★★★☆☆",
  },
  EPIC: {
    badgeVariant: "epic",
    borderClass: "border-purple-400/75 hover:border-purple-300",
    glowClass: "from-purple-500/28 via-fuchsia-500/10 to-transparent",
    ringClass: "border-purple-400/45",
    holoClass: "holo-sheen",
    cornerBorderClass: "border-purple-400/90",
    starColorClass: "text-purple-400",
    stars: "★★★★☆",
  },
  LEGENDARY: {
    badgeVariant: "legendary",
    borderClass:
      "border-crimson-500/90 shadow-[0_0_24px_rgba(255,46,76,0.24)] hover:border-amber-400 hover:shadow-[0_0_32px_rgba(255,46,76,0.42)]",
    glowClass: "from-crimson-500/35 via-amber-500/10 to-transparent",
    ringClass: "border-crimson-500/60",
    holoClass: "holo-sheen",
    cornerBorderClass: "border-amber-400/95",
    starColorClass: "text-amber-300",
    stars: "★★★★★",
  },
};
