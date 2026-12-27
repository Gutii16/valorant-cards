import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";

const botGrantLimiter = new SlidingWindowRateLimiter(30, 60_000);

const ALL_PACK_CODES = [
  "BASIC_PACK",
  "PREMIUM_PACK",
  "SPECIAL_PACK",
  "EVENT_PACK",
  "LEGENDARY_PACK",
  "RADIANT_PACK",
] as const;

const PACK_ALIAS_MAP: Record<string, { codes: string[]; label: string }> = {
  basico: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  básico: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  basic: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  normal: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  plata: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  recluta: { codes: ["BASIC_PACK"], label: "Pack Táctico Básico" },
  premium: { codes: ["PREMIUM_PACK"], label: "Pack División Platino" },
  platino: { codes: ["PREMIUM_PACK"], label: "Pack División Platino" },
  oro: { codes: ["PREMIUM_PACK"], label: "Pack División Platino" },
  division: { codes: ["PREMIUM_PACK"], label: "Pack División Platino" },
  especial: { codes: ["SPECIAL_PACK"], label: "Pack Élite Diamante" },
  special: { codes: ["SPECIAL_PACK"], label: "Pack Élite Diamante" },
  diamante: { codes: ["SPECIAL_PACK"], label: "Pack Élite Diamante" },
  diamond: { codes: ["SPECIAL_PACK"], label: "Pack Élite Diamante" },
  evento: { codes: ["EVENT_PACK"], label: "Pack Ascenso GutaCrew" },
  event: { codes: ["EVENT_PACK"], label: "Pack Ascenso GutaCrew" },
  ascenso: { codes: ["EVENT_PACK"], label: "Pack Ascenso GutaCrew" },
  ascendente: { codes: ["EVENT_PACK"], label: "Pack Ascenso GutaCrew" },
  gutacrew: { codes: ["EVENT_PACK"], label: "Pack Ascenso GutaCrew" },
  legendario: { codes: ["LEGENDARY_PACK"], label: "Pack Sangre Inmortal" },
  legendary: { codes: ["LEGENDARY_PACK"], label: "Pack Sangre Inmortal" },
  inmortal: { codes: ["LEGENDARY_PACK"], label: "Pack Sangre Inmortal" },
  immortal: { codes: ["LEGENDARY_PACK"], label: "Pack Sangre Inmortal" },
  radiante: { codes: ["RADIANT_PACK"], label: "Pack Top 1 Radiante" },
  radiant: { codes: ["RADIANT_PACK"], label: "Pack Top 1 Radiante" },
  supremo: { codes: ["RADIANT_PACK"], label: "Pack Top 1 Radiante" },
  top1: { codes: ["RADIANT_PACK"], label: "Pack Top 1 Radiante" },
  elegir: { codes: [...ALL_PACK_CODES], label: "Pack a elegir (cualquier calidad)" },
  any: { codes: [...ALL_PACK_CODES], label: "Pack a elegir (cualquier calidad)" },
};

const botGrantSchema = z.object({
  targetUsername: z.string().trim().min(2).max(60),
  targetTwitchId: z.string().trim().min(1).max(64).optional(),
  targetDisplayName: z.string().trim().min(1).max(80).optional(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  packAlias: z.string().trim().max(40).optional(),
  giftedBy: z.string().trim().min(1).max(60).default("gutaardo16_"),
  reasonLabel: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const body = botGrantSchema.parse(await request.json());
    botGrantLimiter.consume(`bot-grant:${body.giftedBy.toLowerCase()}`);

    const cleanTarget = body.targetUsername.replace(/^@/, "").toLowerCase();
    const aliasKey = (body.packAlias ?? "basico").toLowerCase();
    const resolved = PACK_ALIAS_MAP[aliasKey] ?? PACK_ALIAS_MAP.basico!;

    const db = getDb();
    const userRows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
      })
      .from(schema.users)
      .where(sql`LOWER(${schema.users.username}) = ${cleanTarget}`)
      .limit(1);

    let target = userRows[0];
    if (!target && body.targetTwitchId) {
      const welcomeBonus = await authRepository.getWelcomeBonusGutocoins();
      const created = await authRepository.upsertUserByTwitchId(
        {
          twitchId: body.targetTwitchId,
          username: cleanTarget,
          displayName: body.targetDisplayName ?? cleanTarget,
          avatarUrl: null,
        },
        { grantAdminRole: false, welcomeBonusGutocoins: welcomeBonus },
      );
      target = {
        id: created.userId,
        username: cleanTarget,
        displayName: body.targetDisplayName ?? cleanTarget,
      };
    }

    if (!target) {
      return apiOk(
        {
          granted: false,
          chatMessage: `@${body.giftedBy} El usuario @${cleanTarget} aún no ha entrado en gutacrew.valorantcards.com con Twitch.`,
        },
        { requestId: getRequestId(request) },
      );
    }

    const batchId = randomUUID();
    const labelPrefix = body.reasonLabel ?? `Regalo en directo de @${body.giftedBy}`;
    await db.insert(schema.userPackVouchers).values(
      Array.from({ length: body.quantity }, (_, idx) => ({
        userId: target.id,
        voucherType: "ADMIN_GIFT",
        label: `${labelPrefix} · ${resolved.label}`,
        allowedPackCodes: resolved.codes,
        source: "ADMIN",
        idempotencyKey: `bot-gift:${batchId}:${idx + 1}`,
      })),
    );

    return apiOk(
      {
        granted: true,
        targetUsername: target.username,
        quantity: body.quantity,
        packLabel: resolved.label,
        chatMessage: `🎁 ¡@${body.giftedBy} ha regalado ${body.quantity}x ${resolved.label} a @${target.displayName}! Ábrelos ya en gutacrew.valorantcards.com/packs`,
      },
      { status: 201, requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
