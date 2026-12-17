import { z } from "zod";
import { economyRepository } from "@/modules/economy/infrastructure/economy.repository";
import type { WalletSnapshot, WalletTransactionDto } from "@/modules/economy/domain/types";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, "Idempotency-Key es obligatorio (mínimo 8 caracteres)")
  .max(128, "Idempotency-Key demasiado largo");

export async function getWalletSnapshotService(userId: string): Promise<WalletSnapshot> {
  return economyRepository.getWalletSnapshot(userId);
}

export async function listWalletTransactionsService(
  userId: string,
  rawParams: Record<string, unknown>,
): Promise<{
  items: WalletTransactionDto[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const { page, pageSize } = paginationSchema.parse(rawParams);
  const { items, total } = await economyRepository.listWalletTransactions(userId, page, pageSize);
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function claimDailyBonusService(userId: string, rawIdempotencyKey: string | null) {
  const key = idempotencyKeySchema.parse(rawIdempotencyKey);
  return economyRepository.claimDailyBonus(userId, key);
}
