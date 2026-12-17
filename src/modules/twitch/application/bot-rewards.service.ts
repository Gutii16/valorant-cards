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
  "LEGENDARY_PACK",
] as const;

export const BITS_SPECIAL_PACK_CODES = ["SPECIAL_PACK", "PREMIUM_PACK"] as const;

export const MIN_BITS_FOR_SPECIAL_PACK = 500;

export const botTwitchRewardEventSchema = z.object({
  eventType: z.enum(["subscribe", "resub", "subgift", "cheer"]),
  eventId: z.string().trim().min(4, "eventId es obligatorio").max(128),
  twitchId: z.string().trim().min(1, "twitchId es obligatorio").max(64),
  username: z.string().trim().min(1, "username es obligatorio").max(60),
  displayName: z.string().trim().min(1).max(80).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  bits: z.coerce.number().int().min(0).max(1_000_000).optional(),
});

export type BotTwitchRewardEventInput = z.infer<typeof botTwitchRewardEventSchema>;

export function computeTwitchRewardVouchersPlan(input: {
  eventType: "subscribe" | "resub" | "subgift" | "cheer";
  bits?: number;
}): {
  granted: boolean;
  count: number;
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
    const count = Math.min(10, Math.floor(bits / MIN_BITS_FOR_SPECIAL_PACK));
    return {
      granted: true,
      count,
      voucherType: "TWITCH_BITS_SPECIAL",
      source: "TWITCH_BITS",
      label: `Recompensa ${MIN_BITS_FOR_SPECIAL_PACK}+ Bits (Sobre Especial)`,
      allowedPackCodes: [...BITS_SPECIAL_PACK_CODES],
    };
  }

  // subscribe, resub, subgift → 2 free choice packs (normal or higher quality)
  return {
    granted: true,
    count: 2,
    voucherType: "TWITCH_SUB_CHOICE",
    source: "TWITCH_SUB",
    label: "Recompensa Suscripción Twitch (Sobre a Elegir)",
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

  const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

  const chatMessage =
    grantedCount === 0
      ? ""
      : plan.source === "TWITCH_SUB"
        ? `🎉 ¡Gracias @${displayName} por tu suscripción! Tienes ${grantedCount} sobres GRATIS a elegir (Normal o calidad superior) → ${cleanHost}/packs`
        : `💎 ¡Gracias @${displayName} por los ${input.bits} Bits! Tienes ${grantedCount} Sobre${grantedCount > 1 ? "s" : ""} Protocolo Especial GRATIS → ${cleanHost}/packs`;

  return {
    grantedCount,
    duplicate: grantedCount === 0,
    chatMessage,
  };
}
