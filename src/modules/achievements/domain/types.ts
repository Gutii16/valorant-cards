export const ACHIEVEMENT_RULE_TYPES = [
  "UNIQUE_CARDS_COUNT",
  "LEGENDARY_CARDS_COUNT",
  "COMPLETED_COLLECTIONS_COUNT",
  "COMPLETE_CATEGORY",
] as const;

export type AchievementRuleType = (typeof ACHIEVEMENT_RULE_TYPES)[number];

export interface AchievementRuleEvaluationInput {
  ruleType: AchievementRuleType;
  ruleConfig: Record<string, unknown>;
  stats: {
    uniqueCardsCount: number;
    legendaryCardsCount: number;
    completedCollectionsCount: number;
  };
  categoryProgress: Record<string, { owned: number; total: number }>;
}

export interface AchievementProgressResult {
  progressValue: number;
  targetValue: number;
  isCompleted: boolean;
}

export interface UserAchievementDto {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  ruleType: AchievementRuleType;
  progressValue: number;
  targetValue: number;
  rewardGutocoins: number;
  rewardXp: number;
  unlockedAt: string | null;
}

export function evaluateAchievementRule(
  input: AchievementRuleEvaluationInput,
): AchievementProgressResult {
  const cfg = input.ruleConfig;

  switch (input.ruleType) {
    case "UNIQUE_CARDS_COUNT": {
      const target = Math.max(1, Number(cfg.threshold ?? 1));
      const progress = Math.max(0, input.stats.uniqueCardsCount);
      return {
        progressValue: Math.min(progress, target),
        targetValue: target,
        isCompleted: progress >= target,
      };
    }
    case "LEGENDARY_CARDS_COUNT": {
      const target = Math.max(1, Number(cfg.threshold ?? 1));
      const progress = Math.max(0, input.stats.legendaryCardsCount);
      return {
        progressValue: Math.min(progress, target),
        targetValue: target,
        isCompleted: progress >= target,
      };
    }
    case "COMPLETED_COLLECTIONS_COUNT": {
      const target = Math.max(1, Number(cfg.threshold ?? 1));
      const progress = Math.max(0, input.stats.completedCollectionsCount);
      return {
        progressValue: Math.min(progress, target),
        targetValue: target,
        isCompleted: progress >= target,
      };
    }
    case "COMPLETE_CATEGORY": {
      const categoryCode = String(cfg.categoryCode ?? "");
      const cat = input.categoryProgress[categoryCode];
      if (!cat || cat.total <= 0) {
        return { progressValue: 0, targetValue: 1, isCompleted: false };
      }
      return {
        progressValue: Math.min(cat.owned, cat.total),
        targetValue: cat.total,
        isCompleted: cat.owned >= cat.total,
      };
    }
  }
}
