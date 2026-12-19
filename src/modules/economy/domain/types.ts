import { z } from "zod";
import { AppError } from "@/lib/http/errors";
import { WALLET_TX_TYPES, type WalletTxType } from "@/modules/packs/domain/types";

export const CURRENCY_CODE = "GUTOCOINS" as const;
export const DAILY_CLAIM_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface WalletSnapshot {
  currency: typeof CURRENCY_CODE;
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  dailyClaim: {
    canClaim: boolean;
    amount: number;
    nextClaimAt: string | null;
  };
}

export interface WalletTransactionDto {
  id: string;
  amount: number;
  balanceAfter: number;
  txType: WalletTxType;
  reason: string;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
}

export const walletLedgerDeltaSchema = z.object({
  amount: z.number().int().refine((v) => v !== 0, "El importe no puede ser cero"),
  txType: z.enum(WALLET_TX_TYPES),
  reason: z.string().trim().min(3).max(250),
});

export function computeNextWalletBalance(currentBalance: number, delta: number): number {
  if (!Number.isInteger(currentBalance) || !Number.isInteger(delta) || delta === 0) {
    throw new AppError("Movimiento económico inválido", "BAD_REQUEST", 400);
  }
  const next = currentBalance + delta;
  if (next < 0) {
    throw new AppError(
      "Saldo de GutoCredits insuficiente para completar esta operación.",
      "INSUFFICIENT_BALANCE",
      422,
      { currentBalance, required: Math.abs(delta) },
    );
  }
  return next;
}

export function evaluateDailyClaimEligibility(
  lastClaimAt: Date | null,
  nowMs = Date.now(),
): { canClaim: boolean; nextClaimAt: string | null } {
  if (!lastClaimAt) {
    return { canClaim: true, nextClaimAt: null };
  }
  const nextEligibleMs = lastClaimAt.getTime() + DAILY_CLAIM_COOLDOWN_MS;
  if (nowMs >= nextEligibleMs) {
    return { canClaim: true, nextClaimAt: null };
  }
  return {
    canClaim: false,
    nextClaimAt: new Date(nextEligibleMs).toISOString(),
  };
}
