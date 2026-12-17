import { z } from "zod";

export const EVENT_REWARD_TYPES = ["GUTOCOINS", "PACK", "CARD"] as const;
export type EventRewardType = (typeof EVENT_REWARD_TYPES)[number];

export type EventPhase = "UPCOMING" | "LIVE" | "ENDED";

export interface EventRewardDto {
  id: string;
  rewardType: EventRewardType;
  rewardConfig: Record<string, unknown>;
  maxClaimsPerUser: number;
  globalCap: number | null;
  claimedCount: number;
  userClaimsCount: number;
  canUserClaim: boolean;
}

export interface EventOverviewDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  bannerImageUrl: string | null;
  startsAt: string;
  endsAt: string;
  phase: EventPhase;
  participationRules: Record<string, unknown>;
  rewards: EventRewardDto[];
}

export const claimEventRewardSchema = z.object({
  rewardId: z.string().uuid("ID de recompensa de evento inválido"),
});

export function getEventPhase(startsAt: Date, endsAt: Date, now = new Date()): EventPhase {
  if (now < startsAt) return "UPCOMING";
  if (now >= endsAt) return "ENDED";
  return "LIVE";
}

export function evaluateEventParticipation(
  rules: Record<string, unknown>,
  collector: { level: number; uniqueCardsCount: number; packsOpenedCount: number },
): { eligible: boolean; reason?: string } {
  const minLevel = Number(rules.minLevel ?? 0);
  if (minLevel > 0 && collector.level < minLevel) {
    return {
      eligible: false,
      reason: `Requiere nivel mínimo ${minLevel} (tienes nivel ${collector.level}).`,
    };
  }

  const minUniqueCards = Number(rules.minUniqueCards ?? 0);
  if (minUniqueCards > 0 && collector.uniqueCardsCount < minUniqueCards) {
    return {
      eligible: false,
      reason: `Requiere al menos ${minUniqueCards} cartas únicas en tu álbum.`,
    };
  }

  const minPacksOpened = Number(rules.minPacksOpened ?? 0);
  if (minPacksOpened > 0 && collector.packsOpenedCount < minPacksOpened) {
    return {
      eligible: false,
      reason: `Requiere haber abierto al menos ${minPacksOpened} sobres.`,
    };
  }

  return { eligible: true };
}
