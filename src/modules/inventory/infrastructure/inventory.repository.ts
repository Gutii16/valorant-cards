import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/http/errors";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import {
  getRecyclableDuplicatesCount,
  getSellableCopiesCount,
  RECYCLE_VALUE_BY_RARITY,
  type InventoryCardEntry,
  type InventoryMovementDto,
  type InventoryMovementType,
  type RecycleDuplicatesInput,
} from "@/modules/inventory/domain/types";
import { refreshUserStatsTx } from "@/modules/packs/infrastructure/packs.repository";

export interface RecycleDuplicatesResultDto {
  recycledCopies: number;
  distinctCardsAffected: number;
  creditedGutocoins: number;
  balanceAfter: number;
  replayed: boolean;
}

export class DrizzleInventoryRepository {
  async listOwnedCardsForUser(userId: string): Promise<InventoryCardEntry[]> {
    const db = getDb();

    const rows = await db
      .select({
        quantity: schema.userInventory.quantity,
        lockedQuantity: schema.userInventory.lockedQuantity,
        firstAcquiredAt: schema.userInventory.firstAcquiredAt,
        lastAcquiredAt: schema.userInventory.lastAcquiredAt,
        cardId: schema.cards.id,
        cardCode: schema.cards.code,
        cardName: schema.cards.name,
        cardDescription: schema.cards.description,
        subcategory: schema.cards.subcategory,
        frontImageUrl: schema.cards.frontImageUrl,
        backImageUrl: schema.cards.backImageUrl,
        season: schema.cards.season,
        publishedAt: schema.cards.publishedAt,
        countsForMainAlbum: schema.cards.countsForMainAlbum,
        metadata: schema.cards.metadata,
        categoryId: schema.cardCategories.id,
        categoryCode: schema.cardCategories.code,
        categoryName: schema.cardCategories.name,
        categoryIcon: schema.cardCategories.icon,
        rarityId: schema.rarities.id,
        rarityCode: schema.rarities.code,
        rarityName: schema.rarities.name,
        rarityRankOrder: schema.rarities.rankOrder,
        rarityColorHex: schema.rarities.colorHex,
        rarityEffectStyle: schema.rarities.effectStyle,
      })
      .from(schema.userInventory)
      .innerJoin(schema.cards, eq(schema.userInventory.cardId, schema.cards.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(
          eq(schema.userInventory.userId, userId),
          gt(schema.userInventory.quantity, 0),
          isNull(schema.cards.deletedAt),
        ),
      )
      .orderBy(desc(schema.userInventory.lastAcquiredAt));

    return rows.map((row) => ({
      quantity: row.quantity,
      lockedQuantity: row.lockedQuantity,
      availableQuantity: Math.max(0, row.quantity - row.lockedQuantity),
      duplicates: Math.max(0, row.quantity - 1),
      firstAcquiredAt: row.firstAcquiredAt.toISOString(),
      lastAcquiredAt: row.lastAcquiredAt.toISOString(),
      card: {
        id: row.cardId,
        code: row.cardCode,
        name: row.cardName,
        description: row.cardDescription,
        subcategory: row.subcategory,
        frontImageUrl: row.frontImageUrl,
        backImageUrl: row.backImageUrl,
        season: row.season,
        publishedAt: row.publishedAt.toISOString(),
        countsForMainAlbum: row.countsForMainAlbum,
        metadata:
          row.metadata && typeof row.metadata === "object"
            ? (row.metadata as Record<string, unknown>)
            : {},
        category: {
          id: row.categoryId,
          code: row.categoryCode as CardCategoryCode,
          name: row.categoryName,
          icon: row.categoryIcon,
        },
        rarity: {
          id: row.rarityId,
          code: row.rarityCode as RarityCode,
          name: row.rarityName,
          rankOrder: row.rarityRankOrder,
          colorHex: row.rarityColorHex,
          effectStyle: row.rarityEffectStyle,
        },
      },
    }));
  }

  async listInventoryMovements(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ items: InventoryMovementDto[]; total: number }> {
    const db = getDb();
    const offset = (page - 1) * pageSize;

    const [countRows, rows] = await Promise.all([
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.inventoryMovements)
        .where(eq(schema.inventoryMovements.userId, userId)),
      db
        .select({
          id: schema.inventoryMovements.id,
          delta: schema.inventoryMovements.delta,
          balanceAfter: schema.inventoryMovements.balanceAfter,
          movementType: schema.inventoryMovements.movementType,
          referenceType: schema.inventoryMovements.referenceType,
          referenceId: schema.inventoryMovements.referenceId,
          createdAt: schema.inventoryMovements.createdAt,
          cardId: schema.cards.id,
          cardCode: schema.cards.code,
          cardName: schema.cards.name,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          categoryName: schema.cardCategories.name,
        })
        .from(schema.inventoryMovements)
        .innerJoin(schema.cards, eq(schema.inventoryMovements.cardId, schema.cards.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
        .where(eq(schema.inventoryMovements.userId, userId))
        .orderBy(desc(schema.inventoryMovements.createdAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    return {
      total: countRows[0]?.count ?? 0,
      items: rows.map((row) => ({
        id: row.id,
        delta: row.delta,
        balanceAfter: row.balanceAfter,
        movementType: row.movementType as InventoryMovementType,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        createdAt: row.createdAt.toISOString(),
        card: {
          id: row.cardId,
          code: row.cardCode,
          name: row.cardName,
          rarityCode: row.rarityCode as RarityCode,
          rarityName: row.rarityName,
          categoryName: row.categoryName,
        },
      })),
    };
  }

  async recycleDuplicatesAtomically(params: {
    userId: string;
    input: RecycleDuplicatesInput;
    idempotencyKey: string;
  }): Promise<RecycleDuplicatesResultDto> {
    const db = getDb();
    const txIdemKey = `recycle:${params.idempotencyKey}`;

    return db.transaction(async (tx) => {
      // 1. Lock wallet row first (consistent lock ordering prevents deadlocks)
      const lockedWallets = await tx
        .select({
          id: schema.walletAccounts.id,
          balance: schema.walletAccounts.balance,
        })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, params.userId))
        .for("update");

      const wallet = lockedWallets[0];
      if (!wallet) {
        throw new NotFoundError("Cuenta de GutoCredits no encontrada.");
      }

      // 2. Idempotency check
      const existingTx = await tx
        .select({
          amount: schema.walletTransactions.amount,
          balanceAfter: schema.walletTransactions.balanceAfter,
        })
        .from(schema.walletTransactions)
        .where(
          and(
            eq(schema.walletTransactions.userId, params.userId),
            eq(schema.walletTransactions.idempotencyKey, txIdemKey),
          ),
        )
        .limit(1);

      if (existingTx[0]) {
        return {
          recycledCopies: 0,
          distinctCardsAffected: 0,
          creditedGutocoins: existingTx[0].amount,
          balanceAfter: existingTx[0].balanceAfter,
          replayed: true,
        };
      }

      // 3. Lock eligible inventory rows FOR UPDATE
      const isDirectSell = params.input.mode === "sell_card";
      const whereClause =
        params.input.mode === "single"
          ? and(
              eq(schema.userInventory.userId, params.userId),
              eq(schema.userInventory.cardId, params.input.cardId),
              gt(schema.userInventory.quantity, 1),
            )
          : params.input.mode === "sell_card"
            ? and(
                eq(schema.userInventory.userId, params.userId),
                eq(schema.userInventory.cardId, params.input.cardId),
                gt(schema.userInventory.quantity, 0),
              )
            : and(
                eq(schema.userInventory.userId, params.userId),
                gt(schema.userInventory.quantity, 1),
              );

      const invRows = await tx
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
          lockedQuantity: schema.userInventory.lockedQuantity,
        })
        .from(schema.userInventory)
        .where(whereClause)
        .for("update");

      if (invRows.length === 0) {
        throw new ConflictError(
          isDirectSell
            ? "No tienes copias disponibles de esta carta para vender."
            : "No tienes copias duplicadas disponibles para reciclar.",
        );
      }

      // Load rarity codes for those cards
      const cardIds = invRows.map((r) => r.cardId);
      const cardMetaRows = await tx
        .select({
          cardId: schema.cards.id,
          cardName: schema.cards.name,
          rarityCode: schema.rarities.code,
        })
        .from(schema.cards)
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            sql`${schema.cards.id} = ANY(ARRAY[${sql.join(
              cardIds.map((id) => sql`${id}::uuid`),
              sql`, `,
            )}])`,
            isNull(schema.cards.deletedAt),
          ),
        );

      const metaByCardId = new Map(cardMetaRows.map((m) => [m.cardId, m]));

      const plan: Array<{
        cardId: string;
        cardName: string;
        recycleQty: number;
        nextQty: number;
        coinsEarned: number;
      }> = [];

      for (const row of invRows) {
        const meta = metaByCardId.get(row.cardId);
        if (!meta) continue;
        const rarityCode = meta.rarityCode as RarityCode;
        const maxRecyclable = isDirectSell
          ? getSellableCopiesCount(row)
          : getRecyclableDuplicatesCount(row);
        if (maxRecyclable <= 0) continue;

        if (
          params.input.mode === "all_duplicates" &&
          !params.input.includeEpicAndLegendary &&
          (rarityCode === "EPIC" || rarityCode === "LEGENDARY")
        ) {
          continue;
        }

        const requestedQty =
          params.input.mode === "single" || params.input.mode === "sell_card"
            ? params.input.quantity
            : maxRecyclable;

        if (
          (params.input.mode === "single" || params.input.mode === "sell_card") &&
          requestedQty > maxRecyclable
        ) {
          throw new ValidationError(
            isDirectSell
              ? `Solo puedes vender hasta ${maxRecyclable} copia(s) disponible(s) de ${meta.cardName}.`
              : `Solo puedes reciclar hasta ${maxRecyclable} duplicado(s) disponibles de ${meta.cardName}.`,
          );
        }

        const recycleQty = Math.min(requestedQty, maxRecyclable);
        const unitCoins = RECYCLE_VALUE_BY_RARITY[rarityCode] ?? 10;
        plan.push({
          cardId: row.cardId,
          cardName: meta.cardName,
          recycleQty,
          nextQty: row.quantity - recycleQty,
          coinsEarned: unitCoins * recycleQty,
        });
      }

      if (plan.length === 0) {
        throw new ConflictError(
          isDirectSell
            ? "Esta carta está bloqueada en un intercambio activo y no se puede vender."
            : "No hay duplicados elegibles disponibles para reciclar.",
        );
      }

      let totalCopies = 0;
      let totalCoins = 0;
      const movements: Array<typeof schema.inventoryMovements.$inferInsert> = [];

      for (const item of plan) {
        totalCopies += item.recycleQty;
        totalCoins += item.coinsEarned;

        await tx
          .update(schema.userInventory)
          .set({ quantity: item.nextQty })
          .where(
            and(
              eq(schema.userInventory.userId, params.userId),
              eq(schema.userInventory.cardId, item.cardId),
            ),
          );

        movements.push({
          userId: params.userId,
          cardId: item.cardId,
          delta: -item.recycleQty,
          balanceAfter: item.nextQty,
          movementType: "DUPLICATE_RECYCLE",
          referenceType: "DUPLICATE_RECYCLE",
          referenceId: null,
        });
      }

      if (movements.length > 0) {
        await tx.insert(schema.inventoryMovements).values(movements);
      }

      const reason =
        plan.length === 1 && plan[0]
          ? isDirectSell
            ? `Venta de ${totalCopies}x carta: ${plan[0].cardName}`
            : `Reciclaje de ${totalCopies}x duplicado: ${plan[0].cardName}`
          : `Reciclaje masivo de ${totalCopies} copias duplicadas (${plan.length} cartas)`;

      const ledger = await applyWalletLedgerEntryTx(tx, {
        userId: params.userId,
        amount: totalCoins,
        txType: "DUPLICATE_RECYCLE",
        reason,
        referenceType: "DUPLICATE_RECYCLE",
        referenceId: null,
        idempotencyKey: txIdemKey,
      });

      await refreshUserStatsTx(tx, params.userId);

      return {
        recycledCopies: totalCopies,
        distinctCardsAffected: plan.length,
        creditedGutocoins: totalCoins,
        balanceAfter: ledger.balanceAfter,
        replayed: false,
      };
    });
  }
}

export const inventoryRepository = new DrizzleInventoryRepository();
