import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/http/errors";
import { TOTAL_RARITY_BPS, type RarityWeightEntry } from "@/modules/cards/domain/rarities";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import {
  computeNextWalletBalance,
  DAILY_CLAIM_COOLDOWN_MS,
  evaluateDailyClaimEligibility,
} from "@/modules/economy/domain/types";
import {
  inventoryQuerySchema,
  queryInventoryEntries,
  type InventoryCardEntry,
} from "@/modules/inventory/domain/types";
import {
  assertPackAvailable,
  computePackBundlePricing,
  isPackAvailableAt,
  renormalizeWeightsTo10000,
  rollPackSlots,
  type PoolCardCandidate,
} from "@/modules/packs/domain/pack-engine";
import { isValidDiscordWebhookUrl } from "@/modules/twitch/infrastructure/discord-webhook";

const STANDARD_WEIGHTS: RarityWeightEntry[] = [
  { rarityId: "r-1", code: "COMMON", rankOrder: 1, weightBps: 5000 },
  { rarityId: "r-2", code: "UNCOMMON", rankOrder: 2, weightBps: 2500 },
  { rarityId: "r-3", code: "RARE", rankOrder: 3, weightBps: 1500 },
  { rarityId: "r-4", code: "EPIC", rankOrder: 4, weightBps: 800 },
  { rarityId: "r-5", code: "LEGENDARY", rankOrder: 5, weightBps: 200 },
];

const LEGENDARY_PACK_WEIGHTS: RarityWeightEntry[] = [
  { rarityId: "r-1", code: "COMMON", rankOrder: 1, weightBps: 1500 },
  { rarityId: "r-2", code: "UNCOMMON", rankOrder: 2, weightBps: 2500 },
  { rarityId: "r-3", code: "RARE", rankOrder: 3, weightBps: 3000 },
  { rarityId: "r-4", code: "EPIC", rankOrder: 4, weightBps: 2000 },
  { rarityId: "r-5", code: "LEGENDARY", rankOrder: 5, weightBps: 1000 },
];

const SAMPLE_POOL: PoolCardCandidate[] = [
  {
    cardId: "c-common",
    code: "GC-001",
    name: "Common Card",
    description: "",
    categoryCode: "WEAPONS",
    categoryName: "Armas",
    categoryIcon: "crosshair",
    subcategory: null,
    rarityId: "r-1",
    rarityCode: "COMMON",
    rarityName: "Común",
    rarityRankOrder: 1,
    rarityColorHex: "#94A3B8",
    rarityEffectStyle: "matte",
    frontImageUrl: "/placeholders/card-emblem.svg",
    backImageUrl: null,
    season: "S01",
    xpNewCard: 20,
    xpDuplicate: 5,
    weightMultiplier: 100,
  },
  {
    cardId: "c-uncommon",
    code: "GC-002",
    name: "Uncommon Card",
    description: "",
    categoryCode: "AGENTS",
    categoryName: "Agentes",
    categoryIcon: "user-check",
    subcategory: null,
    rarityId: "r-2",
    rarityCode: "UNCOMMON",
    rarityName: "Poco Común",
    rarityRankOrder: 2,
    rarityColorHex: "#22C55E",
    rarityEffectStyle: "sheen",
    frontImageUrl: "/placeholders/card-emblem.svg",
    backImageUrl: null,
    season: "S01",
    xpNewCard: 40,
    xpDuplicate: 10,
    weightMultiplier: 100,
  },
  {
    cardId: "c-rare",
    code: "GC-003",
    name: "Rare Card",
    description: "",
    categoryCode: "MAPS",
    categoryName: "Mapas",
    categoryIcon: "map",
    subcategory: null,
    rarityId: "r-3",
    rarityCode: "RARE",
    rarityName: "Rara",
    rarityRankOrder: 3,
    rarityColorHex: "#38BDF8",
    rarityEffectStyle: "foil",
    frontImageUrl: "/placeholders/card-emblem.svg",
    backImageUrl: null,
    season: "S01",
    xpNewCard: 80,
    xpDuplicate: 20,
    weightMultiplier: 100,
  },
  {
    cardId: "c-epic",
    code: "GC-004",
    name: "Epic Card",
    description: "",
    categoryCode: "WEAPON_SKINS",
    categoryName: "Skins de Armas",
    categoryIcon: "sparkles",
    subcategory: null,
    rarityId: "r-4",
    rarityCode: "EPIC",
    rarityName: "Épica",
    rarityRankOrder: 4,
    rarityColorHex: "#C084FC",
    rarityEffectStyle: "prismatic",
    frontImageUrl: "/placeholders/card-emblem.svg",
    backImageUrl: null,
    season: "S01",
    xpNewCard: 150,
    xpDuplicate: 40,
    weightMultiplier: 100,
  },
  {
    cardId: "c-legendary",
    code: "GC-005",
    name: "Legendary Card",
    description: "",
    categoryCode: "AGENTS",
    categoryName: "Agentes",
    categoryIcon: "user-check",
    subcategory: null,
    rarityId: "r-5",
    rarityCode: "LEGENDARY",
    rarityName: "Legendaria",
    rarityRankOrder: 5,
    rarityColorHex: "#FF2E4C",
    rarityEffectStyle: "crimson-holo",
    frontImageUrl: "/placeholders/card-emblem.svg",
    backImageUrl: null,
    season: "S01",
    xpNewCard: 350,
    xpDuplicate: 100,
    weightMultiplier: 100,
  },
];

describe("Economy Gutocoins ledger invariants", () => {
  it("prevents negative balances and rejects zero deltas", () => {
    expect(computeNextWalletBalance(500, -100)).toBe(400);
    expect(computeNextWalletBalance(500, 150)).toBe(650);
    expect(() => computeNextWalletBalance(100, -101)).toThrow(AppError);
    expect(() => computeNextWalletBalance(100, 0)).toThrow(AppError);
  });

  it("enforces 24h daily claim cooldown and idempotency key schema", () => {
    const now = 1_750_000_000_000;
    expect(evaluateDailyClaimEligibility(null, now)).toEqual({
      canClaim: true,
      nextClaimAt: null,
    });

    const recent = new Date(now - 3_600_000);
    const blocked = evaluateDailyClaimEligibility(recent, now);
    expect(blocked.canClaim).toBe(false);
    expect(blocked.nextClaimAt).toBe(new Date(recent.getTime() + DAILY_CLAIM_COOLDOWN_MS).toISOString());

    const expired = new Date(now - DAILY_CLAIM_COOLDOWN_MS - 1000);
    expect(evaluateDailyClaimEligibility(expired, now).canClaim).toBe(true);

    expect(() => idempotencyKeySchema.parse("short")).toThrow();
    expect(idempotencyKeySchema.parse("550e8400-e29b-41d4-a716-446655440000")).toBeTruthy();
  });
});

describe("Cryptographic pack engine & guaranteed slots", () => {
  it("triggers a 5-Legendary God Pack when the ultra-rare God Pack roll succeeds", () => {
    const result = rollPackSlots({
      cardsCount: 5,
      guaranteedSlots: 0,
      guaranteedMinRankOrder: null,
      effectiveWeights: STANDARD_WEIGHTS,
      poolCandidates: SAMPLE_POOL,
      godPackChanceBps: 15,
      godPackRandomInt: () => 0,
      randomInt: () => 0,
    });

    expect(result.wasGodPack).toBe(true);
    expect(result.slots).toHaveLength(5);
    expect(result.slots.every((s) => s.candidate.rarityCode === "LEGENDARY")).toBe(true);
  });

  it("validates pack time windows, active status and soft delete", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    expect(
      isPackAvailableAt({ isActive: true, deletedAt: null, startsAt: null, endsAt: null }, now),
    ).toBe(true);
    expect(
      isPackAvailableAt(
        { isActive: false, deletedAt: null, startsAt: null, endsAt: null },
        now,
      ),
    ).toBe(false);
    expect(
      isPackAvailableAt(
        { isActive: true, deletedAt: new Date(), startsAt: null, endsAt: null },
        now,
      ),
    ).toBe(false);
    expect(() =>
      assertPackAvailable(
        {
          isActive: true,
          deletedAt: null,
          startsAt: new Date("2026-06-02T00:00:00Z"),
          endsAt: null,
        },
        now,
      ),
    ).toThrow(AppError);
    expect(() =>
      assertPackAvailable(
        {
          isActive: true,
          deletedAt: null,
          startsAt: null,
          endsAt: new Date("2026-06-01T11:00:00Z"),
        },
        now,
      ),
    ).toThrow(AppError);
  });

  it("renormalizes partial rarity subsets to sum to exactly 10000 bps", () => {
    const subset = STANDARD_WEIGHTS.filter((w) => w.rankOrder >= 3); // 1500 + 800 + 200 = 2500
    const normalized = renormalizeWeightsTo10000(subset);
    const total = normalized.reduce((acc, w) => acc + w.weightBps, 0);
    expect(total).toBe(TOTAL_RARITY_BPS);
    expect(normalized.find((w) => w.code === "RARE")?.weightBps).toBe(6000);
    expect(normalized.find((w) => w.code === "EPIC")?.weightBps).toBe(3200);
    expect(normalized.find((w) => w.code === "LEGENDARY")?.weightBps).toBe(800);
  });

  it("rejects empty pools before rolling", () => {
    expect(() =>
      rollPackSlots({
        cardsCount: 3,
        guaranteedSlots: 0,
        guaranteedMinRankOrder: null,
        effectiveWeights: STANDARD_WEIGHTS,
        poolCandidates: [],
      }),
    ).toThrow(AppError);
  });

  it("strictly enforces guaranteed minimum rarity on final slot(s)", () => {
    for (let i = 0; i < 300; i += 1) {
      const { slots } = rollPackSlots({
        cardsCount: 5,
        guaranteedSlots: 1,
        guaranteedMinRankOrder: 4, // EPIC or LEGENDARY
        effectiveWeights: LEGENDARY_PACK_WEIGHTS,
        poolCandidates: SAMPLE_POOL,
      });

      expect(slots).toHaveLength(5);
      expect(slots[4]?.wasGuaranteedSlot).toBe(true);
      expect(slots[4]!.candidate.rarityRankOrder).toBeGreaterThanOrEqual(4);
      expect(slots[0]?.wasGuaranteedSlot).toBe(false);
    }
  });

  it("matches boosted LEGENDARY_PACK distribution statistically over 10,000 cards", () => {
    const counts: Record<string, number> = {
      COMMON: 0,
      UNCOMMON: 0,
      RARE: 0,
      EPIC: 0,
      LEGENDARY: 0,
    };

    const openings = 2000; // 2000 * 5 = 10,000 cards without guaranteed distortion
    for (let i = 0; i < openings; i += 1) {
      const { slots } = rollPackSlots({
        cardsCount: 5,
        guaranteedSlots: 0,
        guaranteedMinRankOrder: null,
        effectiveWeights: LEGENDARY_PACK_WEIGHTS,
        poolCandidates: SAMPLE_POOL,
      });
      for (const slot of slots) {
        counts[slot.candidate.rarityCode] = (counts[slot.candidate.rarityCode] ?? 0) + 1;
      }
    }

    const total = openings * 5;
    // LEGENDARY_PACK targets 10% Legendary and 20% Epic
    expect(counts.LEGENDARY! / total).toBeGreaterThan(0.08);
    expect(counts.LEGENDARY! / total).toBeLessThan(0.12);
    expect(counts.EPIC! / total).toBeGreaterThan(0.175);
    expect(counts.EPIC! / total).toBeLessThan(0.225);
  });
});

describe("Inventory summary, duplicates & filtering", () => {
  const entries: InventoryCardEntry[] = [
    {
      quantity: 3,
      lockedQuantity: 1,
      availableQuantity: 2,
      duplicates: 2,
      firstAcquiredAt: "2026-03-01T10:00:00Z",
      lastAcquiredAt: "2026-03-10T10:00:00Z",
      card: {
        id: "c1",
        code: "GC-001",
        name: "Alpha",
        description: "",
        subcategory: null,
        frontImageUrl: "/placeholders/card-emblem.svg",
        backImageUrl: null,
        season: "S01",
        publishedAt: "2026-01-01T00:00:00Z",
        countsForMainAlbum: true,
        metadata: {},
        category: { id: "cat1", code: "AGENTS", name: "Agentes", icon: "user-check" },
        rarity: {
          id: "r5",
          code: "LEGENDARY",
          name: "Legendaria",
          rankOrder: 5,
          colorHex: "#FF2E4C",
          effectStyle: "crimson-holo",
        },
      },
    },
    {
      quantity: 1,
      lockedQuantity: 0,
      availableQuantity: 1,
      duplicates: 0,
      firstAcquiredAt: "2026-03-05T10:00:00Z",
      lastAcquiredAt: "2026-03-05T10:00:00Z",
      card: {
        id: "c2",
        code: "GC-002",
        name: "Beta",
        description: "",
        subcategory: null,
        frontImageUrl: "/placeholders/card-emblem.svg",
        backImageUrl: null,
        season: "S01",
        publishedAt: "2026-01-01T00:00:00Z",
        countsForMainAlbum: true,
        metadata: {},
        category: { id: "cat2", code: "WEAPONS", name: "Armas", icon: "crosshair" },
        rarity: {
          id: "r1",
          code: "COMMON",
          name: "Común",
          rankOrder: 1,
          colorHex: "#94A3B8",
          effectStyle: "matte",
        },
      },
    },
  ];

  it("calculates summary totals and filters duplicates accurately", () => {
    const query = inventoryQuerySchema.parse({ duplicatesOnly: "true" });
    const res = queryInventoryEntries(entries, query);
    expect(res.summary).toEqual({
      uniqueCardsCount: 2,
      totalCopiesCount: 4,
      duplicatesCount: 2,
      lockedCopiesCount: 1,
    });
    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.card.id).toBe("c1");
  });

  it("computes discounted pack bundle totals (-10% x5, -20% x10) accurately", () => {
    // 10 Basic packs (100 GC each) with -20% = 800 GC (200 GC savings)
    expect(computePackBundlePricing(100, 10)).toEqual({
      quantity: 10,
      discountPct: 20,
      originalTotal: 1000,
      finalTotal: 800,
      savings: 200,
    });

    // 5 Basic packs (100 GC each) with -10% = 450 GC (50 GC savings)
    expect(computePackBundlePricing(100, 5)).toEqual({
      quantity: 5,
      discountPct: 10,
      originalTotal: 500,
      finalTotal: 450,
      savings: 50,
    });

    // 10 Legendary packs (750 GC each) with -20% = 6000 GC
    expect(computePackBundlePricing(750, 10).finalTotal).toBe(6000);
    expect(() => computePackBundlePricing(0, 10)).toThrow(AppError);
  });

  it("validates Discord webhook URLs strictly to prevent SSRF", () => {
    expect(isValidDiscordWebhookUrl("https://discord.com/api/webhooks/123456/abcdef")).toBe(true);
    expect(isValidDiscordWebhookUrl("https://discordapp.com/api/webhooks/123456/abcdef")).toBe(true);
    expect(isValidDiscordWebhookUrl("https://evil.example/api/webhooks/123/abc")).toBe(false);
    expect(isValidDiscordWebhookUrl("http://localhost:3000/api")).toBe(false);
  });
});
