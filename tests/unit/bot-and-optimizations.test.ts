import { describe, expect, it } from "vitest";
import { AppError, UnauthorizedError } from "@/lib/http/errors";
import type { PackOpeningResultDto } from "@/modules/packs/infrastructure/packs.repository";
import {
  assertValidBotBearerToken,
  botOpenPackSchema,
  formatBotPackChatMessage,
  resolvePackCodeAlias,
} from "@/modules/twitch/application/bot-pack.service";

describe("Twitch Bot API (!pack) security & formatting", () => {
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
    expect(resolvePackCodeAlias("premium")).toBe("PREMIUM_PACK");
    expect(resolvePackCodeAlias("especial")).toBe("SPECIAL_PACK");
    expect(resolvePackCodeAlias("legendario")).toBe("LEGENDARY_PACK");
    expect(resolvePackCodeAlias("evento")).toBe("EVENT_PACK");
    expect(resolvePackCodeAlias("CUSTOM_S02")).toBe("CUSTOM_S02");
  });

  it("formats concise Twitch-safe (<480 chars) chat messages with new discoveries & balance", () => {
    const opening: PackOpeningResultDto = {
      openingId: "op-1",
      replayed: false,
      pack: { id: "p-1", code: "BASIC_PACK", name: "Sobre Táctico Básico", packType: "BASIC_PACK" },
      costPaid: 100,
      balanceAfter: 400,
      xpGained: 375,
      newLevel: 2,
      openedAt: new Date().toISOString(),
      items: [
        {
          slotIndex: 0,
          wasNewDiscovery: true,
          wasGuaranteedSlot: false,
          newQuantity: 1,
          card: {
            id: "c-1",
            code: "GC-S01-001",
            name: "Vanguard Alpha",
            description: "",
            categoryCode: "AGENTS",
            categoryName: "Agentes",
            subcategory: null,
            rarityCode: "LEGENDARY",
            rarityName: "Legendaria",
            rarityColorHex: "#FF2E4C",
            frontImageUrl: "/placeholders/card-emblem.svg",
            backImageUrl: null,
            season: "S01",
          },
        },
        {
          slotIndex: 1,
          wasNewDiscovery: false,
          wasGuaranteedSlot: false,
          newQuantity: 2,
          card: {
            id: "c-2",
            code: "GC-S01-006",
            name: "Carabina Spectre-X",
            description: "",
            categoryCode: "WEAPONS",
            categoryName: "Armas",
            subcategory: null,
            rarityCode: "COMMON",
            rarityName: "Común",
            rarityColorHex: "#94A3B8",
            frontImageUrl: "/placeholders/card-emblem.svg",
            backImageUrl: null,
            season: "S01",
          },
        },
      ],
    };

    const msg = formatBotPackChatMessage({
      displayName: "GutaFan",
      opening,
      appUrl: "https://cards.gutacrew.com",
    });

    expect(msg.length).toBeLessThanOrEqual(480);
    expect(msg).toContain("@GutaFan");
    expect(msg).toContain("Vanguard Alpha [NUEVA]");
    expect(msg).toContain("Saldo: 400 GC");
    expect(msg).toContain("https://cards.gutacrew.com/album");
  });

  it("validates botOpenPackSchema required fields", () => {
    expect(
      botOpenPackSchema.parse({ twitchId: "12345", username: "gutafan", packCode: "premium" })
        .twitchId,
    ).toBe("12345");
    expect(() => botOpenPackSchema.parse({ twitchId: "", username: "gutafan" })).toThrow();
  });
});
