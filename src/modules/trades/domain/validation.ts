import { z } from "zod";
import { containsProfanity, PROFANITY_ERROR_MESSAGE } from "@/lib/security/profanity";
import type { RarityCode } from "@/modules/cards/domain/rarities";
import { TRADE_STATUSES, type TradeStatus } from "./state-machine";

const tradeItemInputSchema = z.object({
  cardId: z.string().uuid("ID de carta inválido"),
  quantity: z.number().int().min(1).max(20),
});

export const createTradeSchema = z
  .object({
    recipientUsername: z
      .string()
      .trim()
      .min(1, "Debes indicar el nombre de usuario destinatario")
      .max(60),
    offeredCards: z
      .array(tradeItemInputSchema)
      .min(1, "Debes ofrecer al menos una carta")
      .max(10, "Máximo 10 cartas distintas por oferta"),
    requestedCards: z
      .array(tradeItemInputSchema)
      .min(1, "Debes solicitar al menos una carta")
      .max(10, "Máximo 10 cartas distintas por solicitud"),
    note: z
      .string()
      .trim()
      .max(300)
      .refine((v) => !containsProfanity(v), PROFANITY_ERROR_MESSAGE)
      .optional()
      .default(""),
  })
  .refine(
    (data) => new Set(data.offeredCards.map((c) => c.cardId)).size === data.offeredCards.length,
    "No repitas la misma carta en tus cartas ofrecidas; ajusta su cantidad.",
  )
  .refine(
    (data) => new Set(data.requestedCards.map((c) => c.cardId)).size === data.requestedCards.length,
    "No repitas la misma carta en tus cartas solicitadas; ajusta su cantidad.",
  );

export type CreateTradeInput = z.infer<typeof createTradeSchema>;

export const listTradesQuerySchema = z.object({
  status: z.enum(TRADE_STATUSES).optional(),
});

export interface TradeCardItemDto {
  cardId: string;
  code: string;
  name: string;
  rarityCode: RarityCode;
  rarityName: string;
  rarityColorHex: string;
  categoryCode: string;
  categoryName: string;
  frontImageUrl: string;
  quantity: number;
}

export interface TradeDto {
  id: string;
  status: TradeStatus;
  note: string;
  expiresAt: string;
  resolvedAt: string | null;
  createdAt: string;
  direction: "INCOMING" | "OUTGOING";
  initiator: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  recipient: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
  offeredCards: TradeCardItemDto[];
  requestedCards: TradeCardItemDto[];
}

/**
 * Calculates how many copies of a card a user may commit to a trade.
 * When allowTradeLastCopy is false, the collector must retain at least 1 un-traded copy.
 */
export function computeTradableQuantity(
  quantity: number,
  lockedQuantity: number,
  allowTradeLastCopy: boolean,
): number {
  const safeQty = Math.max(0, quantity);
  const safeLocked = Math.max(0, Math.min(lockedQuantity, safeQty));
  const unlocked = safeQty - safeLocked;
  if (allowTradeLastCopy) {
    return unlocked;
  }
  return Math.max(0, unlocked - 1);
}

/**
 * Deduplicates and deterministically orders (userId, cardId) pairs so concurrent
 * transactions always acquire row locks in the exact same order (deadlock prevention).
 */
export function sortInventoryLockKeys(
  keys: ReadonlyArray<{ userId: string; cardId: string }>,
): Array<{ userId: string; cardId: string }> {
  const dedup = new Map<string, { userId: string; cardId: string }>();
  for (const key of keys) {
    dedup.set(`${key.userId}:${key.cardId}`, key);
  }
  return Array.from(dedup.values()).sort(
    (a, b) => a.userId.localeCompare(b.userId) || a.cardId.localeCompare(b.cardId),
  );
}
