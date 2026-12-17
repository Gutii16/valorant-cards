import { describe, expect, it } from "vitest";
import {
  selectRarityByRoll,
  TOTAL_RARITY_BPS,
  validateRarityWeightsSum,
  type RarityWeightEntry,
} from "@/modules/cards/domain/rarities";
import { secureRandomInt } from "@/lib/security/crypto";

const DEFAULT_WEIGHTS: RarityWeightEntry[] = [
  { rarityId: "r-common", code: "COMMON", rankOrder: 1, weightBps: 5000 },
  { rarityId: "r-uncommon", code: "UNCOMMON", rankOrder: 2, weightBps: 2500 },
  { rarityId: "r-rare", code: "RARE", rankOrder: 3, weightBps: 1500 },
  { rarityId: "r-epic", code: "EPIC", rankOrder: 4, weightBps: 800 },
  { rarityId: "r-legendary", code: "LEGENDARY", rankOrder: 5, weightBps: 200 },
];

describe("Rarity basis-points domain rules", () => {
  it("validates default distribution sums to exactly 10000 bps (100%)", () => {
    const result = validateRarityWeightsSum(DEFAULT_WEIGHTS);
    expect(result).toEqual({ valid: true, totalBps: TOTAL_RARITY_BPS });
  });

  it("rejects distributions that do not sum to 10000 bps or contain negative values", () => {
    expect(validateRarityWeightsSum([])).toEqual({ valid: false, totalBps: 0 });
    expect(
      validateRarityWeightsSum([
        { rarityId: "a", code: "COMMON", rankOrder: 1, weightBps: 9999 },
      ]).valid,
    ).toBe(false);
    expect(
      validateRarityWeightsSum([
        { rarityId: "a", code: "COMMON", rankOrder: 1, weightBps: -10 },
        { rarityId: "b", code: "RARE", rankOrder: 2, weightBps: 10010 },
      ]).valid,
    ).toBe(false);
  });

  it("maps exact boundary rolls deterministically", () => {
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 0).code).toBe("COMMON");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 4999).code).toBe("COMMON");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 5000).code).toBe("UNCOMMON");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 7499).code).toBe("UNCOMMON");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 7500).code).toBe("RARE");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 8999).code).toBe("RARE");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 9000).code).toBe("EPIC");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 9799).code).toBe("EPIC");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 9800).code).toBe("LEGENDARY");
    expect(selectRarityByRoll(DEFAULT_WEIGHTS, 9999).code).toBe("LEGENDARY");
  });

  it("rejects out-of-range rolls", () => {
    expect(() => selectRarityByRoll(DEFAULT_WEIGHTS, -1)).toThrow(RangeError);
    expect(() => selectRarityByRoll(DEFAULT_WEIGHTS, 10000)).toThrow(RangeError);
  });

  it("converges close to configured probabilities using crypto RNG over 10,000 rolls", () => {
    const counts: Record<string, number> = {
      COMMON: 0,
      UNCOMMON: 0,
      RARE: 0,
      EPIC: 0,
      LEGENDARY: 0,
    };
    const samples = 10_000;
    for (let i = 0; i < samples; i += 1) {
      const rolled = secureRandomInt(0, TOTAL_RARITY_BPS);
      const rarity = selectRarityByRoll(DEFAULT_WEIGHTS, rolled);
      counts[rarity.code] = (counts[rarity.code] ?? 0) + 1;
    }

    expect(counts.COMMON! / samples).toBeGreaterThan(0.47);
    expect(counts.COMMON! / samples).toBeLessThan(0.53);
    expect(counts.LEGENDARY! / samples).toBeGreaterThan(0.01);
    expect(counts.LEGENDARY! / samples).toBeLessThan(0.035);
  });
});
