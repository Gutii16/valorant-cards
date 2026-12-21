import { describe, expect, it } from "vitest";
import { AppError, UnauthorizedError } from "@/lib/http/errors";
import {
  getRecyclableDuplicatesCount,
  RECYCLE_VALUE_BY_RARITY,
} from "@/modules/inventory/domain/types";
import {
  applyLegendaryPityToWeights,
  computeNextPityCounter,
  computePityStatus,
  PITY_HARD_CAP,
  PITY_SOFT_START,
  rollPackSlots,
  type PoolCardCandidate,
} from "@/modules/packs/domain/pack-engine";
import {
  computeFreePackCooldownStatus,
  formatRemainingCooldownEs,
  type PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";
import {
  assertValidBotBearerToken,
  botOpenPackSchema,
  formatBotPackChatMessage,
  resolvePackCodeAlias,
} from "@/modules/twitch/application/bot-pack.service";
import {
  BITS_SPECIAL_PACK_CODES,
  computeTwitchRewardVouchersPlan,
  SUB_CHOICE_PACK_CODES,
} from "@/modules/twitch/application/bot-rewards.service";
import { matchesEventSubRuleConditions } from "@/modules/twitch/domain/eventsub";

describe("Twitch Bot API (!pack) security, formatting, cooldown & rewards", () => {
  const validSecret = "bot-api-secret-key-with-more-than-24-characters";

  it("enforces constant-time Bearer token validation", () => {
    expect(() => assertValidBotBearerToken("Bearer anything", "")).toThrow(AppError);
    expect(() => assertValidBotBearerToken(null, validSecret)).toThrow(UnauthorizedError);
    expect(() => assertValidBotBearerToken("Basic abc", validSecret)).toThrow(UnauthorizedError);
    expect(() => assertValidBotBearerToken("Bearer wrong-token", validSecret)).toThrow(
      UnauthorizedError,
    );
    expect(() => assertValidBotBearerToken(`Bearer ${validSecret}`, validSecret)).not.toThrow();
  });

  it("resolves friendly Spanish/English !pack aliases to canonical pack codes", () => {
    expect(resolvePackCodeAlias(undefined)).toBe("BASIC_PACK");
    expect(resolvePackCodeAlias("basico")).toBe("BASIC_PACK");
    expect(resolvePackCodeAlias("gratis")).toBe("BASIC_PACK");
    expect(resolvePackCodeAlias("premium")).toBe("PREMIUM_PACK");
    expect(resolvePackCodeAlias("especial")).toBe("SPECIAL_PACK");
    expect(resolvePackCodeAlias("legendario")).toBe("LEGENDARY_PACK");
    expect(resolvePackCodeAlias("evento")).toBe("EVENT_PACK");
    expect(resolvePackCodeAlias("CUSTOM_S02")).toBe("CUSTOM_S02");
  });

  it("formats simple, clean, Twitch-safe (<460 chars) !pack messages with rarity dots & album progress", () => {
    const opening: PackOpeningResultDto = {
      openingId: "op-1",
      replayed: false,
      source: "FREE_COOLDOWN",
      pack: { id: "p-1", code: "BASIC_PACK", name: "Sobre Táctico Básico", packType: "BASIC_PACK" },
      costPaid: 0,
      balanceAfter: 500,
      xpGained: 375,
      newLevel: 2,
      openedAt: new Date().toISOString(),
      albumProgress: {
        uniqueMainCards: 12,
        totalMainCards: 456,
        completionPct: 2.6,
      },
      items: [
        {
          slotIndex: 0,
          wasNewDiscovery: true,
          wasGuaranteedSlot: false,
          newQuantity: 1,
          card: {
            id: "c-1",
            code: "VAL-AGT-013",
            name: "Jett",
            description: "",
            categoryCode: "AGENTS",
            categoryName: "Agentes",
            subcategory: "Duelista",
            rarityCode: "LEGENDARY",
            rarityName: "Legendaria",
            rarityColorHex: "#FF2E4C",
            frontImageUrl: "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
            backImageUrl: null,
            season: "V26",
          },
        },
        {
          slotIndex: 1,
          wasNewDiscovery: false,
          wasGuaranteedSlot: false,
          newQuantity: 2,
          card: {
            id: "c-2",
            code: "VAL-WPN-005",
            name: "Classic",
            description: "",
            categoryCode: "WEAPONS",
            categoryName: "Armas",
            subcategory: "Armas de mano",
            rarityCode: "COMMON",
            rarityName: "Común",
            rarityColorHex: "#94A3B8",
            frontImageUrl: "https://media.valorant-api.com/weapons/29a0cfab-485b-f5d5-779a-b59f85e204a8/displayicon.png",
            backImageUrl: null,
            season: "V26",
          },
        },
      ],
    };

    const msg = formatBotPackChatMessage({
      displayName: "GutaFan",
      opening,
      appUrl: "https://valorantcards.com",
    });

    expect(msg.length).toBeLessThanOrEqual(460);
    expect(msg).toContain("@GutaFan");
    expect(msg).toContain("🟡 Jett (Legendaria)");
    expect(msg).toContain("⚪ Classic (Común)");
    expect(msg).toContain("✨ 1 nueva");
    expect(msg).toContain("Álbum: 12/456 (2.6%)");
    expect(msg).toContain("valorantcards.com/album");
  });

  it("computes shared 15-minute free pack cooldown accurately", () => {
    const now = new Date("2026-12-17T22:00:00.000Z");

    const neverOpened = computeFreePackCooldownStatus({
      lastFreeOpenedAt: null,
      cooldownSeconds: 900,
      now,
    });
    expect(neverOpened.canClaim).toBe(true);
    expect(neverOpened.remainingSeconds).toBe(0);

    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const activeCooldown = computeFreePackCooldownStatus({
      lastFreeOpenedAt: fiveMinAgo,
      cooldownSeconds: 900,
      now,
    });
    expect(activeCooldown.canClaim).toBe(false);
    expect(activeCooldown.remainingSeconds).toBe(600);
    expect(formatRemainingCooldownEs(activeCooldown.remainingSeconds)).toBe("10m");

    const sixteenMinAgo = new Date(now.getTime() - 16 * 60 * 1000);
    const readyAgain = computeFreePackCooldownStatus({
      lastFreeOpenedAt: sixteenMinAgo,
      cooldownSeconds: 900,
      now,
    });
    expect(readyAgain.canClaim).toBe(true);
    expect(readyAgain.remainingSeconds).toBe(0);
  });

  it("computes Twitch Sub (1 standard choice pack) and scalable 5+ Gift Subs / 500+ Bits (2 Elite packs per step) plans", () => {
    const subPlan = computeTwitchRewardVouchersPlan({ eventType: "subscribe" });
    expect(subPlan?.count).toBe(1);
    expect(subPlan?.tier).toBe("STANDARD_SUB");
    expect(subPlan?.voucherType).toBe("TWITCH_SUB_CHOICE");
    expect(subPlan?.allowedPackCodes).toEqual(["BASIC_PACK", "PREMIUM_PACK", "SPECIAL_PACK"]);
    expect(subPlan?.allowedPackCodes).toEqual([...SUB_CHOICE_PACK_CODES]);

    const resubPlan = computeTwitchRewardVouchersPlan({ eventType: "resub" });
    expect(resubPlan?.count).toBe(1);
    expect(resubPlan?.allowedPackCodes).toEqual([...SUB_CHOICE_PACK_CODES]);

    const giftUnder = computeTwitchRewardVouchersPlan({ eventType: "submysterygift", giftCount: 4 });
    expect(giftUnder).toBeNull();

    const gift5 = computeTwitchRewardVouchersPlan({ eventType: "submysterygift", giftCount: 5 });
    expect(gift5?.count).toBe(2);
    expect(gift5?.tier).toBe("ELITE_CONTRIBUTION");
    expect(gift5?.voucherType).toBe("TWITCH_SUB_CHOICE");
    expect(gift5?.allowedPackCodes).toEqual(["EVENT_PACK", "LEGENDARY_PACK", "RADIANT_PACK"]);

    const gift10 = computeTwitchRewardVouchersPlan({ eventType: "submysterygift", giftCount: 10 });
    expect(gift10?.count).toBe(4);

    const gift12 = computeTwitchRewardVouchersPlan({ eventType: "submysterygift", giftCount: 12 });
    expect(gift12?.count).toBe(4);

    const bitsUnder = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 499 });
    expect(bitsUnder).toBeNull();

    const bits500 = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 500 });
    expect(bits500?.count).toBe(2);
    expect(bits500?.tier).toBe("ELITE_CONTRIBUTION");
    expect(bits500?.voucherType).toBe("TWITCH_BITS_SPECIAL");
    expect(bits500?.allowedPackCodes).toEqual(["EVENT_PACK", "LEGENDARY_PACK", "RADIANT_PACK"]);
    expect(bits500?.allowedPackCodes).toEqual([...BITS_SPECIAL_PACK_CODES]);

    const bits1000 = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 1000 });
    expect(bits1000?.count).toBe(4);

    const bitsHuge = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 10_000 });
    expect(bitsHuge?.count).toBe(20);
  });

  it("evaluates channel.cheer minBits EventSub condition", () => {
    expect(matchesEventSubRuleConditions("channel.cheer", { minBits: 500 }, { bits: 499 })).toBe(
      false,
    );
    expect(matchesEventSubRuleConditions("channel.cheer", { minBits: 500 }, { bits: 500 })).toBe(
      true,
    );
  });

  it("validates botOpenPackSchema required fields", () => {
    expect(
      botOpenPackSchema.parse({ twitchId: "12345", username: "gutafan", packCode: "premium" })
        .twitchId,
    ).toBe("12345");
    expect(() => botOpenPackSchema.parse({ twitchId: "", username: "gutafan" })).toThrow();
  });

  it("applies soft pity from 10 packs and 70% Legendary cap on 15th pack", () => {
    const baseWeights = [
      { rarityId: "r1", code: "COMMON" as const, rankOrder: 1, weightBps: 5000 },
      { rarityId: "r2", code: "UNCOMMON" as const, rankOrder: 2, weightBps: 2500 },
      { rarityId: "r3", code: "RARE" as const, rankOrder: 3, weightBps: 1500 },
      { rarityId: "r4", code: "EPIC" as const, rankOrder: 4, weightBps: 800 },
      { rarityId: "r5", code: "LEGENDARY" as const, rankOrder: 5, weightBps: 200 },
    ];

    expect(computePityStatus(0).bonusLegendaryPct).toBe(0);
    expect(computePityStatus(PITY_SOFT_START).bonusLegendaryPct).toBe(5);
    expect(computePityStatus(PITY_HARD_CAP - 1).nextPackGuaranteedLegendary).toBe(true);
    expect(computePityStatus(PITY_HARD_CAP - 1).hardCapLegendaryPct).toBe(70);
    expect(computeNextPityCounter(PITY_HARD_CAP - 1, false)).toBe(0);
    expect(computeNextPityCounter(PITY_HARD_CAP - 1, true)).toBe(0);
    expect(computeNextPityCounter(5, false)).toBe(6);
    expect(resolvePackCodeAlias("radiante")).toBe("RADIANT_PACK");
    expect(resolvePackCodeAlias("supremo")).toBe("RADIANT_PACK");

    const soft = applyLegendaryPityToWeights(baseWeights, 12);
    expect(soft.bonusLegendaryBps).toBe(1500);
    expect(soft.adjustedWeights.reduce((acc, e) => acc + e.weightBps, 0)).toBe(10000);
    expect(soft.adjustedWeights.find((e) => e.code === "LEGENDARY")?.weightBps).toBe(1700);

    const pool: PoolCardCandidate[] = [
      {
        cardId: "c-common",
        code: "VAL-WPN-005",
        name: "Classic",
        description: "",
        categoryCode: "WEAPONS",
        categoryName: "Armas",
        categoryIcon: "crosshair",
        subcategory: null,
        rarityId: "r1",
        rarityCode: "COMMON",
        rarityName: "Común",
        rarityRankOrder: 1,
        rarityColorHex: "#94A3B8",
        rarityEffectStyle: "standard",
        frontImageUrl: "https://media.valorant-api.com/weapons/test.png",
        backImageUrl: null,
        season: "V26",
        xpNewCard: 25,
        xpDuplicate: 5,
        weightMultiplier: 100,
      },
      {
        cardId: "c-leg",
        code: "VAL-AGT-013",
        name: "Jett",
        description: "",
        categoryCode: "AGENTS",
        categoryName: "Agentes",
        categoryIcon: "user",
        subcategory: "Duelista",
        rarityId: "r5",
        rarityCode: "LEGENDARY",
        rarityName: "Legendaria",
        rarityRankOrder: 5,
        rarityColorHex: "#FF2E4C",
        rarityEffectStyle: "legendary",
        frontImageUrl: "https://media.valorant-api.com/agents/test.png",
        backImageUrl: null,
        season: "V26",
        xpNewCard: 150,
        xpDuplicate: 40,
        weightMultiplier: 100,
      },
    ];

    // Roll < 7000 (70% window) triggers Legendary on the 15th pack
    const pityHit = rollPackSlots({
      cardsCount: 3,
      guaranteedSlots: 0,
      guaranteedMinRankOrder: null,
      effectiveWeights: baseWeights,
      poolCandidates: pool,
      pityCounter: PITY_HARD_CAP - 1,
      randomInt: () => 0,
    });
    expect(pityHit.wasHardPityTriggered).toBe(true);
    expect(pityHit.slots.some((s) => s.candidate.rarityCode === "LEGENDARY")).toBe(true);

    // Roll >= 7000 (30% miss window) falls back without triggering hard pity
    let callIdx = 0;
    const pityMiss = rollPackSlots({
      cardsCount: 3,
      guaranteedSlots: 0,
      guaranteedMinRankOrder: null,
      effectiveWeights: baseWeights,
      poolCandidates: pool,
      pityCounter: PITY_HARD_CAP - 1,
      randomInt: (_min, max) => {
        callIdx += 1;
        // First 2 slots roll Common (0), last slot pity roll >= 7000 (7500)
        return max === 10000 && callIdx >= 5 ? 7500 : 0;
      },
    });
    expect(pityMiss.wasHardPityTriggered).toBe(false);
    expect(pityMiss.slots.some((s) => s.candidate.rarityCode === "LEGENDARY")).toBe(false);
  });

  it("never allows recycling the last copy or copies locked in pending trades", () => {
    expect(getRecyclableDuplicatesCount({ quantity: 1, lockedQuantity: 0 })).toBe(0);
    expect(getRecyclableDuplicatesCount({ quantity: 3, lockedQuantity: 0 })).toBe(2);
    expect(getRecyclableDuplicatesCount({ quantity: 3, lockedQuantity: 2 })).toBe(0);
    expect(getRecyclableDuplicatesCount({ quantity: 4, lockedQuantity: 1 })).toBe(2);
    expect(RECYCLE_VALUE_BY_RARITY.COMMON).toBe(10);
    expect(RECYCLE_VALUE_BY_RARITY.LEGENDARY).toBe(300);
  });
});
