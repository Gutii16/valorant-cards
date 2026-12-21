import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { ForbiddenError } from "@/lib/http/errors";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { grantPackVouchersTx } from "@/modules/packs/infrastructure/packs.repository";

export const SUB_CHOICE_PACK_CODES = [
  "BASIC_PACK",
  "PREMIUM_PACK",
  "SPECIAL_PACK",
] as const;

export const ELITE_REWARD_PACK_CODES = [
  "EVENT_PACK",
  "LEGENDARY_PACK",
  "RADIANT_PACK",
] as const;

export const BITS_SPECIAL_PACK_CODES = ELITE_REWARD_PACK_CODES;

export const MIN_BITS_FOR_SPECIAL_PACK = 500;
export const MIN_GIFT_SUBS_FOR_ELITE_PACKS = 5;
export const PACKS_PER_ELITE_STEP = 2;
export const MAX_VOUCHERS_PER_EVENT = 20;

export const botTwitchRewardEventSchema = z.object({
  eventType: z.enum(["subscribe", "resub", "subgift", "submysterygift", "cheer"]),
  eventId: z.string().trim().min(4, "eventId es obligatorio").max(128),
  twitchId: z.string().trim().min(1, "twitchId es obligatorio").max(64),
  username: z.string().trim().min(1, "username es obligatorio").max(60),
  displayName: z.string().trim().min(1).max(80).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  bits: z.coerce.number().int().min(0).max(1_000_000).optional(),
  giftCount: z.coerce.number().int().min(1).max(1_000).optional(),
});

export type BotTwitchRewardEventInput = z.infer<typeof botTwitchRewardEventSchema>;

export function computeTwitchRewardVouchersPlan(input: {
  eventType: "subscribe" | "resub" | "subgift" | "submysterygift" | "cheer";
  bits?: number;
  giftCount?: number;
}): {
  granted: boolean;
  count: number;
  tier: "STANDARD_SUB" | "ELITE_CONTRIBUTION";
  voucherType: "TWITCH_SUB_CHOICE" | "TWITCH_BITS_SPECIAL";
  source: "TWITCH_SUB" | "TWITCH_BITS";
  label: string;
  allowedPackCodes: string[];
} | null {
  if (input.eventType === "cheer") {
    const bits = input.bits ?? 0;
    if (bits < MIN_BITS_FOR_SPECIAL_PACK) {
      return null;
    }
    const steps = Math.floor(bits / MIN_BITS_FOR_SPECIAL_PACK);
    const count = Math.min(MAX_VOUCHERS_PER_EVENT, steps * PACKS_PER_ELITE_STEP);
    return {
      granted: true,
      count,
      tier: "ELITE_CONTRIBUTION",
      voucherType: "TWITCH_BITS_SPECIAL",
      source: "TWITCH_BITS",
      label: `Recompensa ${MIN_BITS_FOR_SPECIAL_PACK}+ Bits (GutaCrew, Legendario o Supremo)`,
      allowedPackCodes: [...ELITE_REWARD_PACK_CODES],
    };
  }

  if (input.eventType === "submysterygift" || input.eventType === "subgift") {
    const giftCount = input.giftCount ?? 1;
    if (giftCount < MIN_GIFT_SUBS_FOR_ELITE_PACKS) {
      return null;
    }
    const steps = Math.floor(giftCount / MIN_GIFT_SUBS_FOR_ELITE_PACKS);
    const count = Math.min(MAX_VOUCHERS_PER_EVENT, steps * PACKS_PER_ELITE_STEP);
    return {
      granted: true,
      count,
      tier: "ELITE_CONTRIBUTION",
      voucherType: "TWITCH_SUB_CHOICE",
      source: "TWITCH_SUB",
      label: `Recompensa ${MIN_GIFT_SUBS_FOR_ELITE_PACKS}+ Subs Regaladas (GutaCrew, Legendario o Supremo)`,
      allowedPackCodes: [...ELITE_REWARD_PACK_CODES],
    };
  }

  // subscribe, resub → 1 free pack (Basic, Premium or Special)
  return {
    granted: true,
    count: 1,
    tier: "STANDARD_SUB",
    voucherType: "TWITCH_SUB_CHOICE",
    source: "TWITCH_SUB",
    label: "Recompensa Suscripción Twitch (Básico, Premium o Especial)",
    allowedPackCodes: [...SUB_CHOICE_PACK_CODES],
  };
}

export async function executeBotTwitchRewardEvent(rawBody: unknown): Promise<{
  grantedCount: number;
  duplicate: boolean;
  chatMessage: string;
}> {
  const input = botTwitchRewardEventSchema.parse(rawBody);
  const displayName = input.displayName ?? input.username;
  const plan = computeTwitchRewardVouchersPlan({
    eventType: input.eventType,
    bits: input.bits,
    giftCount: input.giftCount,
  });

  if (!plan) {
    return {
      grantedCount: 0,
      duplicate: false,
      chatMessage: "",
    };
  }

  const welcomeBonus = await authRepository.getWelcomeBonusGutocoins();
  const userResult = await authRepository.upsertUserByTwitchId(
    {
      twitchId: input.twitchId,
      username: input.username.toLowerCase(),
      displayName,
      avatarUrl: input.avatarUrl ?? null,
    },
    { grantAdminRole: false, welcomeBonusGutocoins: welcomeBonus },
  );

  if (userResult.isBanned) {
    throw new ForbiddenError("Este usuario se encuentra suspendido.");
  }

  const db = getDb();
  const grantedCount = await db.transaction((tx) =>
    grantPackVouchersTx(tx, {
      userId: userResult.userId,
      voucherType: plan.voucherType,
      label: plan.label,
      allowedPackCodes: plan.allowedPackCodes,
      source: plan.source,
      count: plan.count,
      idempotencyBaseKey: `bot-event:${input.eventType}:${input.eventId}`,
    }),
  );

  const appUrl = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  const chatMessage =
    grantedCount === 0
      ? ""
      : plan.tier === "ELITE_CONTRIBUTION"
        ? `🎉 ¡Enhorabuena @${displayName}! Gracias a tu contribución has ganado ${grantedCount} packs de cartas más para abrir (GutaCrew, Legendario o Supremo). Ve a canjearlas ya -> ${appUrl}`
        : `🎉 ¡Enhorabuena @${displayName}! Gracias por tu suscripción, has ganado ${grantedCount} sobre gratis para abrir (Básico, Premium o Especial). Ve a canjearlo ya -> ${appUrl}`;

  return {
    grantedCount,
    duplicate: grantedCount === 0,
    chatMessage,
  };
}
