import { z } from "zod";

export const LEADERBOARD_METRICS = [
  "unique_cards",
  "completion_pct",
  "legendaries",
  "completed_collections",
  "level",
] as const;

export type LeaderboardMetric = (typeof LEADERBOARD_METRICS)[number];

export const leaderboardQuerySchema = z.object({
  metric: z.enum(LEADERBOARD_METRICS).default("unique_cards"),
  page: z.coerce.number().int().min(1).max(100).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25),
});

export type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;

export interface LeaderboardEntryDto {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  communityBadge: string;
  isProfilePublic: boolean;
  level: number;
  xp: number;
  uniqueCardsCount: number;
  totalCardsCount: number;
  legendaryCardsCount: number;
  completedCollectionsCount: number;
  packsOpenedCount: number;
  albumCompletionPct: number;
}
