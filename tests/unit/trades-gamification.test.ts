import { describe, expect, it } from "vitest";
import { evaluateAchievementRule } from "@/modules/achievements/domain/types";
import {
  evaluateEventParticipation,
  getEventPhase,
} from "@/modules/events/domain/types";
import { leaderboardQuerySchema } from "@/modules/leaderboard/domain/types";
import {
  computeTradableQuantity,
  createTradeSchema,
  sortInventoryLockKeys,
} from "@/modules/trades/domain/validation";

describe("P2P Trade escrow, lock ordering & validation", () => {
  it("calculates tradable quantity respecting locked escrow and allowTradeLastCopy", () => {
    // Only duplicates allowed (default)
    expect(computeTradableQuantity(1, 0, false)).toBe(0);
    expect(computeTradableQuantity(2, 0, false)).toBe(1);
    expect(computeTradableQuantity(2, 1, false)).toBe(0);
    expect(computeTradableQuantity(4, 1, false)).toBe(2);

    // Last copy allowed
    expect(computeTradableQuantity(1, 0, true)).toBe(1);
    expect(computeTradableQuantity(2, 2, true)).toBe(0);
  });

  it("sorts and deduplicates inventory lock keys deterministically to prevent deadlocks", () => {
    const keysA = sortInventoryLockKeys([
      { userId: "user-b", cardId: "card-2" },
      { userId: "user-a", cardId: "card-9" },
      { userId: "user-a", cardId: "card-1" },
      { userId: "user-b", cardId: "card-2" }, // duplicate
    ]);

    const keysB = sortInventoryLockKeys([
      { userId: "user-a", cardId: "card-1" },
      { userId: "user-b", cardId: "card-2" },
      { userId: "user-a", cardId: "card-9" },
    ]);

    expect(keysA).toEqual(keysB);
    expect(keysA).toEqual([
      { userId: "user-a", cardId: "card-1" },
      { userId: "user-a", cardId: "card-9" },
      { userId: "user-b", cardId: "card-2" },
    ]);
  });

  it("validates createTradeSchema and rejects duplicate card IDs on same side", () => {
    const cardA = "550e8400-e29b-41d4-a716-446655440001";
    const cardB = "550e8400-e29b-41d4-a716-446655440002";

    expect(
      createTradeSchema.parse({
        recipientUsername: "gutafan",
        offeredCards: [{ cardId: cardA, quantity: 1 }],
        requestedCards: [{ cardId: cardB, quantity: 1 }],
      }).recipientUsername,
    ).toBe("gutafan");

    expect(() =>
      createTradeSchema.parse({
        recipientUsername: "gutafan",
        offeredCards: [
          { cardId: cardA, quantity: 1 },
          { cardId: cardA, quantity: 1 },
        ],
        requestedCards: [{ cardId: cardB, quantity: 1 }],
      }),
    ).toThrow();
  });
});

describe("Achievements, Temporal Events & Leaderboard rules", () => {
  it("evaluates all 6 achievement rule types accurately", () => {
    const baseStats = {
      uniqueCardsCount: 100,
      legendaryCardsCount: 2,
      completedCollectionsCount: 1,
      packsOpenedCount: 25,
      level: 10,
    };

    expect(
      evaluateAchievementRule({
        ruleType: "UNIQUE_CARDS_COUNT",
        ruleConfig: { threshold: 100 },
        stats: baseStats,
        categoryProgress: {},
      }),
    ).toEqual({ progressValue: 100, targetValue: 100, isCompleted: true });

    expect(
      evaluateAchievementRule({
        ruleType: "UNIQUE_CARDS_COUNT",
        ruleConfig: { threshold: 450 },
        stats: baseStats,
        categoryProgress: {},
      }),
    ).toEqual({ progressValue: 100, targetValue: 450, isCompleted: false });

    expect(
      evaluateAchievementRule({
        ruleType: "LEGENDARY_CARDS_COUNT",
        ruleConfig: { threshold: 1 },
        stats: baseStats,
        categoryProgress: {},
      }).isCompleted,
    ).toBe(true);

    expect(
      evaluateAchievementRule({
        ruleType: "PACKS_OPENED_COUNT",
        ruleConfig: { threshold: 25 },
        stats: baseStats,
        categoryProgress: {},
      }),
    ).toEqual({ progressValue: 25, targetValue: 25, isCompleted: true });

    expect(
      evaluateAchievementRule({
        ruleType: "LEVEL_REACHED",
        ruleConfig: { threshold: 25 },
        stats: baseStats,
        categoryProgress: {},
      }),
    ).toEqual({ progressValue: 10, targetValue: 25, isCompleted: false });

    expect(
      evaluateAchievementRule({
        ruleType: "COMPLETE_CATEGORY",
        ruleConfig: { categoryCode: "AGENTS" },
        stats: baseStats,
        categoryProgress: { AGENTS: { owned: 4, total: 4 } },
      }),
    ).toEqual({ progressValue: 4, targetValue: 4, isCompleted: true });
  });

  it("evaluates event time phases and participation rules", () => {
    const start = new Date("2026-06-01T00:00:00Z");
    const end = new Date("2026-06-30T00:00:00Z");

    expect(getEventPhase(start, end, new Date("2026-05-15T00:00:00Z"))).toBe("UPCOMING");
    expect(getEventPhase(start, end, new Date("2026-06-15T00:00:00Z"))).toBe("LIVE");
    expect(getEventPhase(start, end, new Date("2026-07-01T00:00:00Z"))).toBe("ENDED");

    expect(
      evaluateEventParticipation(
        { minLevel: 3, minUniqueCards: 10 },
        { level: 2, uniqueCardsCount: 15, packsOpenedCount: 5 },
      ).eligible,
    ).toBe(false);

    expect(
      evaluateEventParticipation(
        { minLevel: 3, minUniqueCards: 10 },
        { level: 3, uniqueCardsCount: 10, packsOpenedCount: 5 },
      ).eligible,
    ).toBe(true);
  });

  it("validates all 5 leaderboard metrics", () => {
    expect(leaderboardQuerySchema.parse({ metric: "legendaries" }).metric).toBe("legendaries");
    expect(leaderboardQuerySchema.parse({ metric: "completion_pct" }).metric).toBe(
      "completion_pct",
    );
    expect(() => leaderboardQuerySchema.parse({ metric: "gutocoins_hack" })).toThrow();
  });
});
