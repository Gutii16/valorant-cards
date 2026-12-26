import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { AppError, ForbiddenError, RateLimitError, UnauthorizedError } from "@/lib/http/errors";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import {
  formatRemainingCooldownEs,
  packsRepository,
  type PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";

const INVISIBLE_CHARS_RE = /[\u034F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u{E0000}-\u{E007F}]/gu;

const CANONICAL_PACK_CODES = new Set([
  "BASIC_PACK",
  "PREMIUM_PACK",
  "SPECIAL_PACK",
  "EVENT_PACK",
  "LEGENDARY_PACK",
  "RADIANT_PACK",
]);

const PACK_CODE_ALIASES: Record<string, string> = {
  basic: "BASIC_PACK",
  basico: "BASIC_PACK",
  básico: "BASIC_PACK",
  normal: "BASIC_PACK",
  tactico: "BASIC_PACK",
  táctico: "BASIC_PACK",
  gratis: "BASIC_PACK",
  free: "BASIC_PACK",
  plata: "BASIC_PACK",
  silver: "BASIC_PACK",
  recluta: "BASIC_PACK",
  premium: "PREMIUM_PACK",
  oro: "PREMIUM_PACK",
  gold: "PREMIUM_PACK",
  division: "PREMIUM_PACK",
  special: "SPECIAL_PACK",
  especial: "SPECIAL_PACK",
  diamante: "SPECIAL_PACK",
  diamond: "SPECIAL_PACK",
  legendary: "LEGENDARY_PACK",
  legendario: "LEGENDARY_PACK",
  inmortal: "LEGENDARY_PACK",
  immortal: "LEGENDARY_PACK",
  radiant: "RADIANT_PACK",
  radiante: "RADIANT_PACK",
  supremo: "RADIANT_PACK",
  supreme: "RADIANT_PACK",
  top1: "RADIANT_PACK",
  event: "EVENT_PACK",
  evento: "EVENT_PACK",
  gutacrew: "EVENT_PACK",
  ascenso: "EVENT_PACK",
  ascendente: "EVENT_PACK",
};

export function resolvePackCodeAlias(raw?: string | null): string {
  const cleaned = (raw ?? "").replace(INVISIBLE_CHARS_RE, "").trim();
  if (cleaned.length === 0) {
    return "BASIC_PACK";
  }
  const normalized = cleaned.toLowerCase();
  return PACK_CODE_ALIASES[normalized] ?? cleaned.toUpperCase();
}

export function isKnownPackCode(code: string): boolean {
  return CANONICAL_PACK_CODES.has(code);
}

export function assertValidBotBearerToken(
  authorizationHeader: string | null,
  configuredApiKey: string,
): void {
  if (!configuredApiKey || configuredApiKey.length < 24) {
    throw new AppError(
      "TWITCH_BOT_API_KEY no está configurada en el servidor (mín. 24 caracteres).",
      "INTERNAL_ERROR",
      503,
    );
  }

  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Cabecera Authorization Bearer requerida para el bot.");
  }

  const provided = authorizationHeader.slice("Bearer ".length).trim();
  if (!timingSafeEqualStrings(provided, configuredApiKey)) {
    throw new UnauthorizedError("Clave de API del bot inválida.");
  }
}

export const botOpenPackSchema = z.object({
  twitchId: z.string().trim().min(1, "twitchId es obligatorio").max(64),
  username: z.string().trim().min(1, "username es obligatorio").max(60),
  displayName: z.string().trim().min(1).max(80).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  packCode: z.string().trim().max(40).optional(),
  paid: z.boolean().optional(),
  messageId: z.string().trim().min(8).max(128).optional(),
});

export type BotOpenPackInput = z.infer<typeof botOpenPackSchema>;

const RARITY_DOT: Record<string, string> = {
  LEGENDARY: "🟡",
  EPIC: "🟣",
  RARE: "🔵",
  UNCOMMON: "🟢",
  COMMON: "⚪",
};

/**
 * Simple, clean, scannable Twitch chat output for !pack.
 */
export function formatBotPackChatMessage(params: {
  displayName: string;
  opening: PackOpeningResultDto;
  appUrl?: string;
}): string {
  const cardsSummary = params.opening.items
    .map((item) => {
      const dot = RARITY_DOT[item.card.rarityCode] ?? "⚪";
      const isHighlight =
        item.card.rarityCode === "LEGENDARY" || item.card.rarityCode === "EPIC";
      return isHighlight
        ? `${dot} ${item.card.name} (${item.card.rarityName})`
        : `${dot} ${item.card.name}`;
    })
    .join(" · ");

  const newCount = params.opening.items.filter((i) => i.wasNewDiscovery).length;
  const newTag =
    newCount === 0
      ? "Repetidas"
      : newCount === 1
        ? "✨ 1 nueva"
        : `✨ ${newCount} nuevas`;

  const albumText = params.opening.albumProgress
    ? ` | Álbum: ${params.opening.albumProgress.uniqueMainCards}/${params.opening.albumProgress.totalMainCards} (${params.opening.albumProgress.completionPct}%)`
    : "";

  const costTag = params.opening.costPaid > 0 ? ` (-${params.opening.costPaid} GC)` : "";
  const cleanHost = (params.appUrl ?? publicEnv.NEXT_PUBLIC_APP_URL)
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");

  const message = `@${params.displayName}${costTag} ${cardsSummary} | ${newTag}${albumText} → ${cleanHost}/album`;

  // Twitch chat limit is 500 chars; keep comfortably under 460
  return message.length > 460 ? `${message.slice(0, 457)}...` : message;
}

export async function executeBotPackOpening(params: {
  rawBody: unknown;
  headerIdempotencyKey: string | null;
}): Promise<{
  opening: PackOpeningResultDto | null;
  onCooldown: boolean;
  remainingSeconds: number;
  chatMessage: string;
  userCreated: boolean;
}> {
  const input = botOpenPackSchema.parse(params.rawBody);
  const idempotencyKey = idempotencyKeySchema.parse(
    params.headerIdempotencyKey ?? input.messageId,
  );
  const rawPackCode = (input.packCode ?? "").replace(INVISIBLE_CHARS_RE, "").trim();
  const resolvedCode = resolvePackCodeAlias(rawPackCode);
  // If viewer wrote extra chat text / emotes / 7TV invisible chars after !pack (e.g. "!pack vamos"),
  // fall back cleanly to the free BASIC_PACK instead of throwing "Pack no encontrado".
  const packCode = isKnownPackCode(resolvedCode) ? resolvedCode : "BASIC_PACK";
  const displayName = input.displayName ?? input.username;
  const useSharedFreeCooldown = !input.paid && packCode === "BASIC_PACK";

  // Resolve or auto-register viewer by canonical Twitch ID (same account they get when logging in on web!)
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

  try {
    const opening = await packsRepository.openPackAtomically({
      userId: userResult.userId,
      packIdOrCode: useSharedFreeCooldown ? "BASIC_PACK" : packCode,
      idempotencyKey: `bot:${idempotencyKey}`,
      mode: useSharedFreeCooldown ? "FREE_COOLDOWN" : "PURCHASE",
      skipWatchTimeGate: true,
    });

    const chatMessage = formatBotPackChatMessage({ displayName, opening });

    return {
      opening,
      onCooldown: false,
      remainingSeconds: 0,
      chatMessage,
      userCreated: userResult.isNewUser,
    };
  } catch (error) {
    if (error instanceof RateLimitError) {
      const remainingSeconds = Number(error.details?.remainingSeconds ?? 0);
      const pretty = formatRemainingCooldownEs(remainingSeconds);
      const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, "");
      return {
        opening: null,
        onCooldown: true,
        remainingSeconds,
        chatMessage: `@${displayName} ⏳ Próximo !pack gratis en ${pretty}. Puedes abrir packs extra en ${cleanHost}/packs`,
        userCreated: userResult.isNewUser,
      };
    }
    throw error;
  }
}
