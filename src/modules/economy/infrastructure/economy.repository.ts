import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import {
  computeNextWalletBalance,
  CURRENCY_CODE,
  evaluateDailyClaimEligibility,
  type WalletSnapshot,
  type WalletTransactionDto,
} from "@/modules/economy/domain/types";
import type { WalletTxType } from "@/modules/packs/domain/types";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export interface ApplyLedgerEntryParams {
  userId: string;
  amount: number;
  txType: WalletTxType;
  reason: string;
  referenceType?: string | null;
  referenceId?: string | null;
  idempotencyKey?: string | null;
  createdBy?: string | null;
}

/**
 * Applies a Gutocoins balance mutation atomically inside an existing SQL transaction.
 * Acquires a row-level FOR UPDATE lock on wallet_accounts and appends an immutable
 * ledger record in wallet_transactions.
 */
export async function applyWalletLedgerEntryTx(
  tx: DbTx,
  params: ApplyLedgerEntryParams,
): Promise<{
  transactionId: string;
  balanceAfter: number;
  replayed: boolean;
}> {
  // Lock the user's wallet row first to serialize concurrent debits/credits
  const lockedWallets = await tx
    .select({
      id: schema.walletAccounts.id,
      balance: schema.walletAccounts.balance,
      lifetimeEarned: schema.walletAccounts.lifetimeEarned,
      lifetimeSpent: schema.walletAccounts.lifetimeSpent,
    })
    .from(schema.walletAccounts)
    .where(eq(schema.walletAccounts.userId, params.userId))
    .for("update");

  const wallet = lockedWallets[0];
  if (!wallet) {
    throw new NotFoundError("Cuenta de GutoCredits no encontrada");
  }

  // Idempotency check AFTER acquiring lock to eliminate race conditions
  if (params.idempotencyKey) {
    const existing = await tx
      .select({
        id: schema.walletTransactions.id,
        balanceAfter: schema.walletTransactions.balanceAfter,
      })
      .from(schema.walletTransactions)
      .where(
        and(
          eq(schema.walletTransactions.userId, params.userId),
          eq(schema.walletTransactions.idempotencyKey, params.idempotencyKey),
        ),
      )
      .limit(1);

    if (existing[0]) {
      return {
        transactionId: existing[0].id,
        balanceAfter: existing[0].balanceAfter,
        replayed: true,
      };
    }
  }

  const balanceAfter = computeNextWalletBalance(wallet.balance, params.amount);
  const nextEarned =
    params.amount > 0 ? wallet.lifetimeEarned + params.amount : wallet.lifetimeEarned;
  const nextSpent =
    params.amount < 0 ? wallet.lifetimeSpent + Math.abs(params.amount) : wallet.lifetimeSpent;

  await tx
    .update(schema.walletAccounts)
    .set({
      balance: balanceAfter,
      lifetimeEarned: nextEarned,
      lifetimeSpent: nextSpent,
    })
    .where(eq(schema.walletAccounts.id, wallet.id));

  const inserted = await tx
    .insert(schema.walletTransactions)
    .values({
      walletAccountId: wallet.id,
      userId: params.userId,
      amount: params.amount,
      balanceAfter,
      txType: params.txType,
      reason: params.reason,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
      idempotencyKey: params.idempotencyKey ?? null,
      createdBy: params.createdBy ?? null,
    })
    .returning({ id: schema.walletTransactions.id });

  const txRow = inserted[0];
  if (!txRow) {
    throw new Error("Failed to insert wallet transaction");
  }

  return {
    transactionId: txRow.id,
    balanceAfter,
    replayed: false,
  };
}

export class DrizzleEconomyRepository {
  async getDailyBonusAmount(txOrDb: DbTx | AppDatabase = getDb()): Promise<number> {
    const rows = await txOrDb
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "daily_claim_gutocoins"))
      .limit(1);

    const val = rows[0]?.value;
    if (typeof val === "number" && Number.isInteger(val) && val > 0) {
      return val;
    }
    return 150;
  }

  async getWalletSnapshot(userId: string): Promise<WalletSnapshot> {
    const db = getDb();
    const [walletRows, lastClaimRows, dailyAmount] = await Promise.all([
      db
        .select({
          balance: schema.walletAccounts.balance,
          lifetimeEarned: schema.walletAccounts.lifetimeEarned,
          lifetimeSpent: schema.walletAccounts.lifetimeSpent,
        })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, userId))
        .limit(1),
      db
        .select({ createdAt: schema.walletTransactions.createdAt })
        .from(schema.walletTransactions)
        .where(
          and(
            eq(schema.walletTransactions.userId, userId),
            eq(schema.walletTransactions.txType, "DAILY_BONUS"),
          ),
        )
        .orderBy(desc(schema.walletTransactions.createdAt))
        .limit(1),
      this.getDailyBonusAmount(db),
    ]);

    const wallet = walletRows[0] ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 };
    const eligibility = evaluateDailyClaimEligibility(lastClaimRows[0]?.createdAt ?? null);

    return {
      currency: CURRENCY_CODE,
      balance: wallet.balance,
      lifetimeEarned: wallet.lifetimeEarned,
      lifetimeSpent: wallet.lifetimeSpent,
      dailyClaim: {
        canClaim: eligibility.canClaim,
        amount: dailyAmount,
        nextClaimAt: eligibility.nextClaimAt,
      },
    };
  }

  async listWalletTransactions(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ items: WalletTransactionDto[]; total: number }> {
    const db = getDb();
    const offset = (page - 1) * pageSize;

    const [countRows, rows] = await Promise.all([
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.walletTransactions)
        .where(eq(schema.walletTransactions.userId, userId)),
      db
        .select({
          id: schema.walletTransactions.id,
          amount: schema.walletTransactions.amount,
          balanceAfter: schema.walletTransactions.balanceAfter,
          txType: schema.walletTransactions.txType,
          reason: schema.walletTransactions.reason,
          referenceType: schema.walletTransactions.referenceType,
          referenceId: schema.walletTransactions.referenceId,
          createdAt: schema.walletTransactions.createdAt,
        })
        .from(schema.walletTransactions)
        .where(eq(schema.walletTransactions.userId, userId))
        .orderBy(desc(schema.walletTransactions.createdAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    return {
      total: countRows[0]?.count ?? 0,
      items: rows.map((row) => ({
        id: row.id,
        amount: row.amount,
        balanceAfter: row.balanceAfter,
        txType: row.txType as WalletTxType,
        reason: row.reason,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async claimDailyBonus(
    userId: string,
    idempotencyKey: string,
  ): Promise<{
    creditedAmount: number;
    balanceAfter: number;
    transactionId: string;
    replayed: boolean;
  }> {
    const db = getDb();
    return db.transaction(async (tx) => {
      // Lock wallet row first so two concurrent daily-claim requests serialize strictly
      const locked = await tx
        .select({ id: schema.walletAccounts.id })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, userId))
        .for("update");

      if (!locked[0]) {
        throw new NotFoundError("Cuenta de GutoCredits no encontrada");
      }

      // Replay check before cooldown check
      const existing = await tx
        .select({
          id: schema.walletTransactions.id,
          amount: schema.walletTransactions.amount,
          balanceAfter: schema.walletTransactions.balanceAfter,
        })
        .from(schema.walletTransactions)
        .where(
          and(
            eq(schema.walletTransactions.userId, userId),
            eq(schema.walletTransactions.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);

      if (existing[0]) {
        return {
          creditedAmount: existing[0].amount,
          balanceAfter: existing[0].balanceAfter,
          transactionId: existing[0].id,
          replayed: true,
        };
      }

      const lastClaimRows = await tx
        .select({ createdAt: schema.walletTransactions.createdAt })
        .from(schema.walletTransactions)
        .where(
          and(
            eq(schema.walletTransactions.userId, userId),
            eq(schema.walletTransactions.txType, "DAILY_BONUS"),
          ),
        )
        .orderBy(desc(schema.walletTransactions.createdAt))
        .limit(1);

      const eligibility = evaluateDailyClaimEligibility(lastClaimRows[0]?.createdAt ?? null);
      if (!eligibility.canClaim) {
        throw new ConflictError("Ya reclamaste tu recompensa diaria de GutoCredits.", {
          nextClaimAt: eligibility.nextClaimAt,
        });
      }

      const amount = await this.getDailyBonusAmount(tx);
      const entry = await applyWalletLedgerEntryTx(tx, {
        userId,
        amount,
        txType: "DAILY_BONUS",
        reason: "Recompensa diaria de coleccionista GutaCrew",
        referenceType: "DAILY_CLAIM",
        idempotencyKey,
      });

      return {
        creditedAmount: amount,
        balanceAfter: entry.balanceAfter,
        transactionId: entry.transactionId,
        replayed: entry.replayed,
      };
    });
  }
}

export const economyRepository = new DrizzleEconomyRepository();
