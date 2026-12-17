import { describe, expect, it } from "vitest";
import { AppError, UnauthorizedError } from "@/lib/http/errors";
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

  it("computes shared 12-minute free pack cooldown accurately", () => {
    const now = new Date("2026-12-17T22:00:00.000Z");

    const neverOpened = computeFreePackCooldownStatus({
      lastFreeOpenedAt: null,
      cooldownSeconds: 720,
      now,
    });
    expect(neverOpened.canClaim).toBe(true);
    expect(neverOpened.remainingSeconds).toBe(0);

    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const activeCooldown = computeFreePackCooldownStatus({
      lastFreeOpenedAt: fiveMinAgo,
      cooldownSeconds: 720,
      now,
    });
    expect(activeCooldown.canClaim).toBe(false);
    expect(activeCooldown.remainingSeconds).toBe(420);
    expect(formatRemainingCooldownEs(activeCooldown.remainingSeconds)).toBe("7m");

    const thirteenMinAgo = new Date(now.getTime() - 13 * 60 * 1000);
    const readyAgain = computeFreePackCooldownStatus({
      lastFreeOpenedAt: thirteenMinAgo,
      cooldownSeconds: 720,
      now,
    });
    expect(readyAgain.canClaim).toBe(true);
    expect(readyAgain.remainingSeconds).toBe(0);
  });

  it("computes Twitch Sub (2 choice packs) and 500+ Bits (1 Special Pack) reward voucher plans", () => {
    const subPlan = computeTwitchRewardVouchersPlan({ eventType: "subscribe" });
    expect(subPlan?.count).toBe(2);
    expect(subPlan?.voucherType).toBe("TWITCH_SUB_CHOICE");
    expect(subPlan?.allowedPackCodes).toEqual([...SUB_CHOICE_PACK_CODES]);

    const bitsUnder = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 499 });
    expect(bitsUnder).toBeNull();

    const bits500 = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 500 });
    expect(bits500?.count).toBe(1);
    expect(bits500?.voucherType).toBe("TWITCH_BITS_SPECIAL");
    expect(bits500?.allowedPackCodes).toEqual([...BITS_SPECIAL_PACK_CODES]);

    const bits1000 = computeTwitchRewardVouchersPlan({ eventType: "cheer", bits: 1000 });
    expect(bits1000?.count).toBe(2);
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
});
