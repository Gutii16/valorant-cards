import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/http/errors";
import {
  detectImageMimeFromMagicBytes,
  MAX_UPLOAD_IMAGE_BYTES,
  validateImageUploadBuffer,
} from "@/lib/security/file-upload";
import {
  adminCreateCardSchema,
  adminCreatePackSchema,
  adminEconomyAdjustSchema,
  adminGrantCardRewardSchema,
  adminUpdateRarityWeightsSchema,
} from "@/modules/admin/domain/schemas";

describe("Admin image upload magic-bytes validation", () => {
  it("accepts real PNG, JPEG, and WebP binary signatures and generates UUID paths", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(detectImageMimeFromMagicBytes(pngBytes)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(jpgBytes)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(webpBytes)).toBe("image/webp");

    const validated = validateImageUploadBuffer({
      bytes: pngBytes,
      declaredMime: "image/png",
      folder: "cards",
    });
    expect(validated.detectedMime).toBe("image/png");
    expect(validated.storagePath).toMatch(/^cards\/\d{4}\/\d{2}\/[0-9a-f-]+\.png$/);
  });

  it("blocks SVG/HTML XSS payloads spoofed with image/png MIME type", () => {
    const svgPayload = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    expect(detectImageMimeFromMagicBytes(svgPayload)).toBeNull();
    expect(() =>
      validateImageUploadBuffer({
        bytes: svgPayload,
        declaredMime: "image/png",
        folder: "cards",
      }),
    ).toThrow(ValidationError);
  });

  it("rejects empty files and files exceeding 4 MB", () => {
    expect(() =>
      validateImageUploadBuffer({
        bytes: new Uint8Array(0),
        declaredMime: "image/png",
        folder: "packs",
      }),
    ).toThrow(ValidationError);

    const oversized = new Uint8Array(MAX_UPLOAD_IMAGE_BYTES + 1);
    oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(() =>
      validateImageUploadBuffer({
        bytes: oversized,
        declaredMime: "image/png",
        folder: "cards",
      }),
    ).toThrow(ValidationError);
  });
});

describe("Admin schemas for rarities, packs, economy & rewards", () => {
  const r1 = "550e8400-e29b-41d4-a716-446655440011";
  const r2 = "550e8400-e29b-41d4-a716-446655440012";

  it("enforces exact 10000 bps sum and mandatory audit reason for rarity weights", () => {
    expect(
      adminUpdateRarityWeightsSchema.parse({
        reason: "Balanceo de temporada 01",
        weights: [
          { rarityId: r1, weightBps: 7500 },
          { rarityId: r2, weightBps: 2500 },
        ],
      }).weights,
    ).toHaveLength(2);

    // Sum != 10000 rejected
    expect(() =>
      adminUpdateRarityWeightsSchema.parse({
        reason: "Balanceo inválido",
        weights: [
          { rarityId: r1, weightBps: 7500 },
          { rarityId: r2, weightBps: 2499 },
        ],
      }),
    ).toThrow();

    // Missing reason rejected
    expect(() =>
      adminUpdateRarityWeightsSchema.parse({
        reason: "no",
        weights: [
          { rarityId: r1, weightBps: 5000 },
          { rarityId: r2, weightBps: 5000 },
        ],
      }),
    ).toThrow();
  });

  it("validates custom pack weights and guaranteed slots bounds", () => {
    expect(() =>
      adminCreatePackSchema.parse({
        code: "BAD_PACK",
        packType: "SPECIAL_PACK",
        name: "Bad Pack",
        cardsCount: 3,
        costGutocoins: 100,
        guaranteedSlots: 5,
      }),
    ).toThrow();

    expect(() =>
      adminCreatePackSchema.parse({
        code: "CUSTOM_BAD",
        packType: "LEGENDARY_PACK",
        name: "Custom Bad",
        cardsCount: 5,
        costGutocoins: 500,
        useGlobalRarityWeights: false,
        customWeights: [{ rarityId: r1, weightBps: 9000 }],
      }),
    ).toThrow();
  });

  it("requires non-zero amount and mandatory reason for economy/reward grants", () => {
    expect(() =>
      adminEconomyAdjustSchema.parse({
        targetUsername: "gutafan",
        amount: 0,
        reason: "Ajuste nulo",
      }),
    ).toThrow();

    expect(() =>
      adminGrantCardRewardSchema.parse({
        targetUsername: "gutafan",
        cardId: r1,
        quantity: 1,
        reason: "ok",
      }),
    ).toThrow();

    expect(() =>
      adminCreateCardSchema.parse({
        code: "INVALID CODE WITH SPACES!",
        name: "Test",
        categoryId: r1,
        rarityId: r2,
      }),
    ).toThrow();
  });
});
