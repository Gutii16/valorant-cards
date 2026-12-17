import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import {
  evaluateAchievementRule,
  type AchievementRuleType,
  type UserAchievementDto,
} from "@/modules/achievements/domain/types";
import { computeLevelFromXp } from "@/modules/users/domain/level";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export interface UnlockedAchievementSummary {
  id: string;
  code: string;
  name: string;
  rewardGutocoins: number;
  rewardXp: number;
}

/**
 * Evaluates all active achievements inside an open SQL transaction.
 * Idempotently unlocks completed achievements and grants Gutocoins/XP rewards once.
 */
export async function evaluateUserAchievementsTx(
  tx: DbTx,
  userId: string,
): Promise<UnlockedAchievementSummary[]> {
  const [activeAchievements, existingRows, statsRows, categoryRows] = await Promise.all([
    tx
      .select()
      .from(schema.achievements)
      .where(and(eq(schema.achievements.isActive, true), isNull(schema.achievements.deletedAt))),
    tx
      .select()
      .from(schema.userAchievements)
      .where(eq(schema.userAchievements.userId, userId)),
    tx
      .select()
      .from(schema.userStats)
      .where(eq(schema.userStats.userId, userId))
      .limit(1),
    tx.execute<{ category_code: string; total_cards: number; owned_cards: number }>(sql`
      SELECT
        cc.code AS category_code,
        COUNT(c.id)::int AS total_cards,
        COUNT(ui.card_id) FILTER (WHERE ui.quantity > 0)::int AS owned_cards
      FROM public.card_categories cc
      INNER JOIN public.cards c ON c.category_id = cc.id
      LEFT JOIN public.user_inventory ui
        ON ui.card_id = c.id AND ui.user_id = ${userId}::uuid
      WHERE cc.is_active = TRUE
        AND c.is_active = TRUE
        AND c.deleted_at IS NULL
      GROUP BY cc.code
    `),
  ]);

  const stats = statsRows[0] ?? {
    uniqueCardsCount: 0,
    legendaryCardsCount: 0,
    completedCollectionsCount: 0,
  };

  const categoryProgress: Record<string, { owned: number; total: number }> = {};
  for (const row of categoryRows) {
    categoryProgress[row.category_code] = {
      owned: row.owned_cards,
      total: row.total_cards,
    };
  }

  const existingMap = new Map(existingRows.map((row) => [row.achievementId, row]));
  const newlyUnlocked: UnlockedAchievementSummary[] = [];
  let totalBonusXp = 0;

  for (const ach of activeAchievements) {
    const existing = existingMap.get(ach.id);
    if (existing?.unlockedAt) {
      continue;
    }

    const evaluation = evaluateAchievementRule({
      ruleType: ach.ruleType as AchievementRuleType,
      ruleConfig:
        ach.ruleConfig && typeof ach.ruleConfig === "object"
          ? (ach.ruleConfig as Record<string, unknown>)
          : {},
      stats: {
        uniqueCardsCount: stats.uniqueCardsCount,
        legendaryCardsCount: stats.legendaryCardsCount,
        completedCollectionsCount: stats.completedCollectionsCount,
      },
      categoryProgress,
    });

    const now = new Date();
    const unlockedAt = evaluation.isCompleted ? now : null;

    await tx
      .insert(schema.userAchievements)
      .values({
        userId,
        achievementId: ach.id,
        progressValue: evaluation.progressValue,
        unlockedAt,
        rewardClaimedAt: unlockedAt,
      })
      .onConflictDoUpdate({
        target: [schema.userAchievements.userId, schema.userAchievements.achievementId],
        set: {
          progressValue: evaluation.progressValue,
          ...(unlockedAt ? { unlockedAt, rewardClaimedAt: unlockedAt } : {}),
        },
      });

    if (evaluation.isCompleted) {
      if (ach.rewardGutocoins > 0) {
        await applyWalletLedgerEntryTx(tx, {
          userId,
          amount: ach.rewardGutocoins,
          txType: "ACHIEVEMENT_REWARD",
          reason: `Logro desbloqueado: ${ach.name}`,
          referenceType: "ACHIEVEMENT",
          referenceId: ach.id,
          idempotencyKey: `achievement:${userId}:${ach.id}`,
        });
      }

      totalBonusXp += ach.rewardXp;
      newlyUnlocked.push({
        id: ach.id,
        code: ach.code,
        name: ach.name,
        rewardGutocoins: ach.rewardGutocoins,
        rewardXp: ach.rewardXp,
      });
    }
  }

  if (totalBonusXp > 0) {
    const userRows = await tx
      .select({ xp: schema.users.xp })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .for("update");
    const nextXp = (userRows[0]?.xp ?? 0) + totalBonusXp;
    const levelInfo = computeLevelFromXp(nextXp);

    await tx
      .update(schema.users)
      .set({ xp: nextXp, level: levelInfo.level })
      .where(eq(schema.users.id, userId));
  }

  return newlyUnlocked;
}

export async function listUserAchievements(userId: string): Promise<UserAchievementDto[]> {
  const db = getDb();
  const [allAchievements, userProgressRows] = await Promise.all([
    db
      .select()
      .from(schema.achievements)
      .where(and(eq(schema.achievements.isActive, true), isNull(schema.achievements.deletedAt)))
      .orderBy(asc(schema.achievements.rewardGutocoins), asc(schema.achievements.name)),
    db
      .select()
      .from(schema.userAchievements)
      .where(eq(schema.userAchievements.userId, userId)),
  ]);

  const progressMap = new Map(userProgressRows.map((p) => [p.achievementId, p]));

  return allAchievements.map((ach) => {
    const prog = progressMap.get(ach.id);
    const cfg =
      ach.ruleConfig && typeof ach.ruleConfig === "object"
        ? (ach.ruleConfig as Record<string, unknown>)
        : {};
    const targetValue =
      ach.ruleType === "COMPLETE_CATEGORY" ? Math.max(1, prog?.progressValue ?? 1) : Number(cfg.threshold ?? 1);

    return {
      id: ach.id,
      code: ach.code,
      name: ach.name,
      description: ach.description,
      icon: ach.icon,
      ruleType: ach.ruleType as AchievementRuleType,
      progressValue: prog?.progressValue ?? 0,
      targetValue,
      rewardGutocoins: ach.rewardGutocoins,
      rewardXp: ach.rewardXp,
      unlockedAt: prog?.unlockedAt ? prog.unlockedAt.toISOString() : null,
    };
  });
}
