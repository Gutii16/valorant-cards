import { z } from "zod";
import { TOTAL_RARITY_BPS } from "@/modules/cards/domain/rarities";
import { PACK_TYPES } from "@/modules/packs/domain/types";
import { ACHIEVEMENT_RULE_TYPES } from "@/modules/achievements/domain/types";

export const adminCreateCardSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/i, "El código solo puede contener letras, números, - y _"),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(600).default(""),
  categoryId: z.string().uuid(),
  subcategory: z.string().trim().max(60).nullable().optional(),
  rarityId: z.string().uuid(),
  frontImageUrl: z.string().trim().min(1).max(500).default("/placeholders/card-emblem.svg"),
  backImageUrl: z.string().trim().max(500).nullable().optional(),
  season: z.string().trim().min(1).max(24).default("S01"),
  countsForMainAlbum: z.boolean().default(true),
  isActive: z.boolean().default(true),
  collectionId: z.string().uuid().optional(),
  slotNumber: z.coerce.number().int().min(1).max(9999).optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const adminUpdateCardSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(600).optional(),
  categoryId: z.string().uuid().optional(),
  subcategory: z.string().trim().max(60).nullable().optional(),
  rarityId: z.string().uuid().optional(),
  frontImageUrl: z.string().trim().min(1).max(500).optional(),
  backImageUrl: z.string().trim().max(500).nullable().optional(),
  season: z.string().trim().min(1).max(24).optional(),
  countsForMainAlbum: z.boolean().optional(),
  isActive: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const adminCreateCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(""),
  icon: z.string().trim().min(1).max(40).default("layers"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10),
});

export const adminCreateCollectionSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug debe estar en minúsculas y guiones"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).default(""),
  season: z.string().trim().min(1).max(24).default("S01"),
  countsForMainAlbum: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const adminUpdateRarityWeightsSchema = z
  .object({
    reason: z.string().trim().min(5, "Debes indicar el motivo del cambio").max(250),
    weights: z
      .array(
        z.object({
          rarityId: z.string().uuid(),
          weightBps: z.coerce.number().int().min(0).max(TOTAL_RARITY_BPS),
        }),
      )
      .min(1),
  })
  .refine(
    (data) => new Set(data.weights.map((w) => w.rarityId)).size === data.weights.length,
    "No puede haber rarezas duplicadas en la lista de probabilidades.",
  )
  .refine(
    (data) => data.weights.reduce((acc, item) => acc + item.weightBps, 0) === TOTAL_RARITY_BPS,
    `La suma total de probabilidades debe ser exactamente ${TOTAL_RARITY_BPS} bps (100.00%).`,
  );

export const adminCreatePackSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .transform((v) => v.toUpperCase()),
    packType: z.enum(PACK_TYPES),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(400).default(""),
    imageUrl: z.string().trim().max(500).nullable().optional(),
    cardsCount: z.coerce.number().int().min(1).max(20),
    costGutocoins: z.coerce.number().int().min(0).max(1_000_000),
    useGlobalRarityWeights: z.boolean().default(true),
    guaranteedMinRarityId: z.string().uuid().nullable().optional(),
    guaranteedSlots: z.coerce.number().int().min(0).max(20).default(0),
    collectionId: z.string().uuid().optional(),
    isActive: z.boolean().default(true),
    customWeights: z
      .array(
        z.object({
          rarityId: z.string().uuid(),
          weightBps: z.coerce.number().int().min(0).max(TOTAL_RARITY_BPS),
        }),
      )
      .optional(),
  })
  .refine((data) => data.guaranteedSlots <= data.cardsCount, {
    message: "guaranteedSlots no puede superar cardsCount",
  })
  .refine(
    (data) =>
      data.useGlobalRarityWeights ||
      (Array.isArray(data.customWeights) &&
        data.customWeights.reduce((acc, w) => acc + w.weightBps, 0) === TOTAL_RARITY_BPS),
    {
      message: "Los pesos personalizados del pack deben sumar exactamente 10000 bps (100%).",
    },
  );

export const adminEconomyAdjustSchema = z.object({
  targetUsername: z.string().trim().min(1).max(60),
  amount: z.coerce
    .number()
    .int()
    .min(-1_000_000)
    .max(1_000_000)
    .refine((v) => v !== 0, "El ajuste no puede ser 0"),
  reason: z.string().trim().min(5, "El motivo del ajuste es obligatorio (mín. 5 caracteres)").max(250),
});

export const adminGrantCardRewardSchema = z.object({
  targetUsername: z.string().trim().min(1).max(60),
  cardId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  reason: z.string().trim().min(5, "El motivo de la entrega es obligatorio").max(250),
});

const VALID_COMMUNITY_BADGES = new Set(["FOLLOWER", "SUBSCRIBER", "VIP", "MOD", "BROADCASTER"]);
const COMMUNITY_BADGE_ORDER = ["BROADCASTER", "MOD", "VIP", "SUBSCRIBER", "FOLLOWER"] as const;

export const adminUpdateUserSchema = z.object({
  userId: z.string().uuid(),
  isBanned: z.boolean().optional(),
  grantAdmin: z.boolean().optional(),
  communityBadge: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine(
      (val) => {
        const parts = val
          .split(/[,+|/\s]+/)
          .map((p) => p.trim().toUpperCase())
          .filter(Boolean);
        return parts.length > 0 && parts.every((p) => VALID_COMMUNITY_BADGES.has(p));
      },
      { message: "Etiqueta comunitaria inválida" },
    )
    .transform((val) => {
      const set = new Set(
        val
          .split(/[,+|/\s]+/)
          .map((p) => p.trim().toUpperCase())
          .filter((p) => VALID_COMMUNITY_BADGES.has(p)),
      );
      if (set.size > 1 && set.has("FOLLOWER")) set.delete("FOLLOWER");
      return COMMUNITY_BADGE_ORDER.filter((b) => set.has(b)).join(",") || "FOLLOWER";
    })
    .optional(),
  reason: z.string().trim().min(5, "Debes indicar un motivo auditable").max(250),
});

export const adminCreateEventSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9-]+$/),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(600).default(""),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    minLevel: z.coerce.number().int().min(1).default(1),
    rewardGutocoins: z.coerce.number().int().min(0).default(0),
    globalCap: z.coerce.number().int().min(1).nullable().optional(),
  })
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), {
    message: "endsAt debe ser posterior a startsAt",
  });

export const adminCreateAchievementSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).default(""),
  ruleType: z.enum(ACHIEVEMENT_RULE_TYPES),
  threshold: z.coerce.number().int().min(1).max(100_000).optional(),
  categoryCode: z.string().trim().optional(),
  rewardGutocoins: z.coerce.number().int().min(0).max(100_000).default(0),
  rewardXp: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const adminUpdateSettingSchema = z.object({
  key: z.string().trim().min(2).max(80),
  value: z.unknown(),
  description: z.string().trim().max(250).optional(),
  reason: z.string().trim().min(3).max(250).default("Actualización de configuración"),
});
