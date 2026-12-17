import crypto from "node:crypto";
import { z } from "zod";
import { ForbiddenError } from "@/lib/http/errors";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { TWITCH_EVENTSUB_TYPES, type TwitchEventSubType } from "./types";

export const TWITCH_EVENTSUB_MAX_TIMESTAMP_DRIFT_MS = 10 * 60 * 1000; // 10 minutes per Twitch spec

export const TWITCH_HEADERS = {
  MESSAGE_ID: "twitch-eventsub-message-id",
  MESSAGE_TIMESTAMP: "twitch-eventsub-message-timestamp",
  MESSAGE_SIGNATURE: "twitch-eventsub-message-signature",
  MESSAGE_TYPE: "twitch-eventsub-message-type",
  SUBSCRIPTION_TYPE: "twitch-eventsub-subscription-type",
} as const;

export type TwitchMessageType =
  | "webhook_callback_verification"
  | "notification"
  | "revocation";

export interface VerifiedEventSubEnvelope {
  messageId: string;
  messageTimestamp: Date;
  messageType: TwitchMessageType;
  subscriptionType: string;
}

export function computeTwitchEventSubSignature(
  secret: string,
  messageId: string,
  timestamp: string,
  rawBody: string,
): string {
  const hmac = crypto
    .createHmac("sha256", secret)
    .update(`${messageId}${timestamp}${rawBody}`, "utf8")
    .digest("hex");
  return `sha256=${hmac}`;
}

/**
 * Verifies Twitch EventSub webhook authenticity:
 * 1. Mandatory headers presence
 * 2. Timestamp freshness (<= 10 minutes drift) against replay attacks
 * 3. Constant-time HMAC-SHA256 signature verification on raw payload bytes
 */
export function verifyTwitchEventSubRequest(params: {
  headers: Headers;
  rawBody: string;
  secret: string;
  nowMs?: number;
}): VerifiedEventSubEnvelope {
  const messageId = params.headers.get(TWITCH_HEADERS.MESSAGE_ID)?.trim();
  const timestampRaw = params.headers.get(TWITCH_HEADERS.MESSAGE_TIMESTAMP)?.trim();
  const signature = params.headers.get(TWITCH_HEADERS.MESSAGE_SIGNATURE)?.trim();
  const messageType = params.headers.get(TWITCH_HEADERS.MESSAGE_TYPE)?.trim();
  const subscriptionType = params.headers.get(TWITCH_HEADERS.SUBSCRIPTION_TYPE)?.trim() ?? "";

  if (!messageId || !timestampRaw || !signature || !messageType) {
    throw new ForbiddenError("Cabeceras Twitch EventSub incompletas.");
  }

  const parsedTsMs = Date.parse(timestampRaw);
  if (Number.isNaN(parsedTsMs)) {
    throw new ForbiddenError("Timestamp de Twitch EventSub inválido.");
  }

  const nowMs = params.nowMs ?? Date.now();
  if (Math.abs(nowMs - parsedTsMs) > TWITCH_EVENTSUB_MAX_TIMESTAMP_DRIFT_MS) {
    throw new ForbiddenError("Timestamp de Twitch EventSub fuera de ventana anti-replay (10m).");
  }

  const expectedSignature = computeTwitchEventSubSignature(
    params.secret,
    messageId,
    timestampRaw,
    params.rawBody,
  );

  if (!timingSafeEqualStrings(signature.toLowerCase(), expectedSignature.toLowerCase())) {
    throw new ForbiddenError("Firma HMAC-SHA256 de Twitch EventSub inválida.");
  }

  if (
    messageType !== "webhook_callback_verification" &&
    messageType !== "notification" &&
    messageType !== "revocation"
  ) {
    throw new ForbiddenError("Tipo de mensaje EventSub no soportado.");
  }

  return {
    messageId,
    messageTimestamp: new Date(parsedTsMs),
    messageType,
    subscriptionType,
  };
}

export function isSupportedEventSubType(value: string): value is TwitchEventSubType {
  return (TWITCH_EVENTSUB_TYPES as readonly string[]).includes(value);
}

/**
 * Extracts the canonical Twitch User ID from supported EventSub event payloads.
 */
export function extractTwitchActorId(
  eventType: TwitchEventSubType,
  eventPayload: Record<string, unknown>,
): string | null {
  if (eventType === "channel.raid") {
    const fromId = eventPayload.from_broadcaster_user_id;
    return typeof fromId === "string" && fromId.trim().length > 0 ? fromId.trim() : null;
  }

  const userId = eventPayload.user_id;
  return typeof userId === "string" && userId.trim().length > 0 ? userId.trim() : null;
}

/**
 * Evaluates configurable JSON conditions for an EventSub reward rule.
 */
export function matchesEventSubRuleConditions(
  eventType: TwitchEventSubType,
  conditions: Record<string, unknown>,
  eventPayload: Record<string, unknown>,
): boolean {
  if (eventType === "channel.raid") {
    const minViewers = Number(conditions.minViewers ?? 0);
    const viewers = Number(eventPayload.viewers ?? 0);
    if (minViewers > 0 && viewers < minViewers) {
      return false;
    }
  }

  if (eventType === "channel.subscribe" || eventType === "channel.subscription.message") {
    const minTier = Number(conditions.minTier ?? 0);
    const tier = Number(eventPayload.tier ?? 1000);
    if (minTier > 0 && tier < minTier) {
      return false;
    }
    if (conditions.ignoreGifts === true && eventPayload.is_gift === true) {
      return false;
    }
  }

  if (eventType === "channel.cheer") {
    const minBits = Number(conditions.minBits ?? 0);
    const bits = Number(eventPayload.bits ?? 0);
    if (minBits > 0 && bits < minBits) {
      return false;
    }
  }

  return true;
}

/**
 * Master safeguard: live rewards remain strictly disabled until ALL prerequisites are configured:
 * - Non-empty TWITCH_EVENTSUB_SECRET
 * - Env var TWITCH_EVENTSUB_LIVE_REWARDS_ENABLED="true"
 * - DB system_settings key `eventsub_rewards_live_enabled` === true
 */
export function canExecuteLiveTwitchRewards(params: {
  secretConfigured: boolean;
  envLiveFlag: boolean;
  dbLiveFlag: boolean;
}): boolean {
  return params.secretConfigured && params.envLiveFlag && params.dbLiveFlag;
}

export const adminCreateTwitchRuleSchema = z.object({
  eventType: z.enum(TWITCH_EVENTSUB_TYPES),
  name: z.string().trim().min(2).max(100),
  isEnabled: z.boolean().default(false),
  rewardType: z.enum(["GUTOCOINS", "PACK", "PACK_VOUCHER", "CARD"]),
  rewardAmount: z.coerce.number().int().min(1).max(100_000).optional(),
  cardCode: z.string().trim().optional(),
  minViewers: z.coerce.number().int().min(0).optional(),
  minTier: z.coerce.number().int().min(1000).max(3000).optional(),
  minBits: z.coerce.number().int().min(1).max(1_000_000).optional(),
  cooldownSeconds: z.coerce.number().int().min(0).max(86400 * 30).default(0),
});

export const adminToggleTwitchRuleSchema = z.object({
  ruleId: z.string().uuid(),
  isEnabled: z.boolean(),
});
