import { z } from "zod";
import {
  createTradeSchema,
  listTradesQuerySchema,
  type TradeDto,
} from "@/modules/trades/domain/validation";
import { tradesRepository } from "@/modules/trades/infrastructure/trades.repository";

const tradeIdSchema = z.string().uuid("ID de intercambio inválido");

export async function listUserTradesService(
  userId: string,
  rawQuery: Record<string, unknown>,
): Promise<TradeDto[]> {
  const { status } = listTradesQuerySchema.parse(rawQuery);
  return tradesRepository.listTradesForUser(userId, status);
}

export async function createTradeService(
  initiatorUserId: string,
  rawPayload: unknown,
): Promise<{ tradeId: string }> {
  const input = createTradeSchema.parse(rawPayload);
  return tradesRepository.createTradeAtomically(initiatorUserId, input);
}

export async function acceptTradeService(tradeId: string, actorUserId: string) {
  const id = tradeIdSchema.parse(tradeId);
  return tradesRepository.acceptTradeAtomically(id, actorUserId);
}

export async function rejectTradeService(tradeId: string, actorUserId: string) {
  const id = tradeIdSchema.parse(tradeId);
  return tradesRepository.resolveWithoutSwapAtomically(id, actorUserId, "REJECTED");
}

export async function cancelTradeService(tradeId: string, actorUserId: string) {
  const id = tradeIdSchema.parse(tradeId);
  return tradesRepository.resolveWithoutSwapAtomically(id, actorUserId, "CANCELLED");
}
