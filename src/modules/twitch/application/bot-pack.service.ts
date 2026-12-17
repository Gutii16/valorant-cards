import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { AppError, ForbiddenError, UnauthorizedError } from "@/lib/http/errors";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import {
  packsRepository,
  type PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";

const PACK_CODE_ALIASES: Record<string, string> = {
  basic: "BASIC_PACK",
  basico: "BASIC_PACK",
  básico: "BASIC_PACK",
  premium: "PREMIUM_PACK",
  special: "SPECIAL_PACK",
  especial: "SPECIAL_PACK",
  legendary: "LEGENDARY_PACK",
  legendario: "LEGENDARY_PACK",
  event: "EVENT_PACK",
  evento: "EVENT_PACK",
};

export function resolvePackCodeAlias(raw?: string | null): string {
  if (!raw || raw.trim().length === 0) {
    return "BASIC_PACK";
  }
  const normalized = raw.trim().toLowerCase();
  return PACK_CODE_ALIASES[normalized] ?? raw.trim().toUpperCase();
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
  messageId: z.string().trim().min(8).max(128).optional(),
});

export type BotOpenPackInput = z.infer<typeof botOpenPackSchema>;

export function formatBotPackChatMessage(params: {
  displayName: string;
  opening: PackOpeningResultDto;
  appUrl?: string;
}): string {
  const rarityPrefix: Record<string, string> = {
    LEGENDARY: "🔥LEGENDARIA",
    EPIC: "★ÉPICA",
    RARE: "◆Rara",
    UNCOMMON: "Poco Común",
    COMMON: "Común",
  };

  const cardsSummary = params.opening.items
    .map((item) => {
      const label = rarityPrefix[item.card.rarityCode] ?? item.card.rarityName;
      const tag = item.wasNewDiscovery ? " [NUEVA]" : "";
      return `[${label}] ${item.card.name}${tag}`;
    })
    .join(" · ");

  const baseUrl = (params.appUrl ?? publicEnv.NEXT_PUBLIC_APP_URL).replace(/\/$/, "");
  const message = `@${params.displayName} abrió ${params.opening.pack.name} (-${params.opening.costPaid} GC): ${cardsSummary} | Saldo: ${params.opening.balanceAfter} GC → ${baseUrl}/album`;

  // Twitch chat limit is 500 chars; keep comfortably under 480
  return message.length > 480 ? `${message.slice(0, 477)}...` : message;
}

export async function executeBotPackOpening(params: {
  rawBody: unknown;
  headerIdempotencyKey: string | null;
}): Promise<{
  opening: PackOpeningResultDto;
  chatMessage: string;
  userCreated: boolean;
}> {
  const input = botOpenPackSchema.parse(params.rawBody);
  const idempotencyKey = idempotencyKeySchema.parse(
    params.headerIdempotencyKey ?? input.messageId,
  );
  const packCode = resolvePackCodeAlias(input.packCode);
  const displayName = input.displayName ?? input.username;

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

  const opening = await packsRepository.openPackAtomically({
    userId: userResult.userId,
    packIdOrCode: packCode,
    idempotencyKey: `bot:${idempotencyKey}`,
  });

  const chatMessage = formatBotPackChatMessage({ displayName, opening });

  return {
    opening,
    chatMessage,
    userCreated: userResult.isNewUser,
  };
}
