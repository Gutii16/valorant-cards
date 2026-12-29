import { and, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import type { RarityCode } from "@/modules/cards/domain/rarities";
import { refreshUserStatsTx } from "@/modules/packs/infrastructure/packs.repository";
import { canTransitionTradeStatus, type TradeStatus } from "@/modules/trades/domain/state-machine";
import {
  computeTradableQuantity,
  sortInventoryLockKeys,
  type CreateTradeInput,
  type TradeCardItemDto,
  type TradeDto,
} from "@/modules/trades/domain/validation";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

async function getTradeSettingsTx(tx: DbTx): Promise<{
  allowTradeLastCopy: boolean;
  tradeTtlHours: number;
}> {
  const rows = await tx
    .select({ key: schema.systemSettings.key, value: schema.systemSettings.value })
    .from(schema.systemSettings)
    .where(inArray(schema.systemSettings.key, ["allow_trade_last_copy", "trade_ttl_hours"]));

  let allowTradeLastCopy = true;
  let tradeTtlHours = 72;

  for (const row of rows) {
    if (row.key === "allow_trade_last_copy" && typeof row.value === "boolean") {
      allowTradeLastCopy = row.value;
    }
    if (row.key === "trade_ttl_hours" && typeof row.value === "number" && row.value >= 1) {
      tradeTtlHours = Math.min(336, Math.floor(row.value));
    }
  }

  return { allowTradeLastCopy, tradeTtlHours };
}

async function releaseInitiatorEscrowTx(
  tx: DbTx,
  tradeId: string,
  initiatorUserId: string,
): Promise<void> {
  const offeredItems = await tx
    .select({
      cardId: schema.tradeItems.cardId,
      quantity: schema.tradeItems.quantity,
    })
    .from(schema.tradeItems)
    .where(
      and(
        eq(schema.tradeItems.tradeId, tradeId),
        eq(schema.tradeItems.ownerUserId, initiatorUserId),
      ),
    );

  const sortedCardIds = offeredItems.map((i) => i.cardId).sort();
  if (sortedCardIds.length === 0) return;

  const invRows = await tx
    .select({
      cardId: schema.userInventory.cardId,
      lockedQuantity: schema.userInventory.lockedQuantity,
    })
    .from(schema.userInventory)
    .where(
      and(
        eq(schema.userInventory.userId, initiatorUserId),
        inArray(schema.userInventory.cardId, sortedCardIds),
      ),
    )
    .for("update");

  const invMap = new Map(invRows.map((r) => [r.cardId, r.lockedQuantity]));

  for (const item of offeredItems) {
    const currentLocked = invMap.get(item.cardId) ?? 0;
    const nextLocked = Math.max(0, currentLocked - item.quantity);
    await tx
      .update(schema.userInventory)
      .set({ lockedQuantity: nextLocked })
      .where(
        and(
          eq(schema.userInventory.userId, initiatorUserId),
          eq(schema.userInventory.cardId, item.cardId),
        ),
      );
  }
}

export class DrizzleTradesRepository {
  /**
   * Lazily expires PENDING trades whose expires_at has passed and releases their escrow locks.
   */
  async expireStaleTradesForUser(userId: string): Promise<number> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const now = new Date();
      const stale = await tx
        .select({
          id: schema.trades.id,
          initiatorUserId: schema.trades.initiatorUserId,
        })
        .from(schema.trades)
        .where(
          and(
            eq(schema.trades.status, "PENDING"),
            lte(schema.trades.expiresAt, now),
            or(
              eq(schema.trades.initiatorUserId, userId),
              eq(schema.trades.recipientUserId, userId),
            ),
          ),
        )
        .for("update");

      for (const trade of stale) {
        await releaseInitiatorEscrowTx(tx, trade.id, trade.initiatorUserId);
        await tx
          .update(schema.trades)
          .set({ status: "EXPIRED", resolvedAt: now })
          .where(eq(schema.trades.id, trade.id));
      }

      return stale.length;
    });
  }

  async createTradeAtomically(
    initiatorUserId: string,
    input: CreateTradeInput,
  ): Promise<{ tradeId: string }> {
    const db = getDb();

    return db.transaction(async (tx) => {
      const normalizedRecipient = input.recipientUsername.trim().toLowerCase();
      const recipientRows = await tx
        .select({
          id: schema.users.id,
          isBanned: schema.users.isBanned,
        })
        .from(schema.users)
        .where(sql`LOWER(${schema.users.username}) = ${normalizedRecipient}`)
        .limit(1);

      const recipient = recipientRows[0];
      if (!recipient || recipient.isBanned) {
        throw new NotFoundError("Usuario destinatario no encontrado o no disponible");
      }

      if (recipient.id === initiatorUserId) {
        throw new AppError(
          "No puedes crear un intercambio contigo mismo.",
          "INVALID_TRADE_STATE",
          422,
        );
      }

      const settings = await getTradeSettingsTx(tx);

      // Lock all involved inventory rows in deterministic order to avoid deadlocks
      const lockKeys = sortInventoryLockKeys([
        ...input.offeredCards.map((c) => ({ userId: initiatorUserId, cardId: c.cardId })),
        ...input.requestedCards.map((c) => ({ userId: recipient.id, cardId: c.cardId })),
      ]);

      const lockedMap = new Map<string, { quantity: number; lockedQuantity: number }>();
      for (const key of lockKeys) {
        const rows = await tx
          .select({
            quantity: schema.userInventory.quantity,
            lockedQuantity: schema.userInventory.lockedQuantity,
          })
          .from(schema.userInventory)
          .where(
            and(
              eq(schema.userInventory.userId, key.userId),
              eq(schema.userInventory.cardId, key.cardId),
            ),
          )
          .for("update");
        if (rows[0]) {
          lockedMap.set(`${key.userId}:${key.cardId}`, rows[0]);
        }
      }

      // Validate initiator's offered cards & escrow them
      for (const offer of input.offeredCards) {
        const inv = lockedMap.get(`${initiatorUserId}:${offer.cardId}`);
        const tradable = inv
          ? computeTradableQuantity(inv.quantity, inv.lockedQuantity, settings.allowTradeLastCopy)
          : 0;

        if (tradable < offer.quantity) {
          throw new AppError(
            settings.allowTradeLastCopy
              ? "No dispones de suficientes copias libres de alguna de las cartas ofrecidas."
              : "Solo puedes ofrecer duplicados libres (debes conservar al menos 1 copia en tu álbum).",
            "INVALID_TRADE_STATE",
            422,
          );
        }
      }

      // Early check that recipient actually owns requested cards
      for (const req of input.requestedCards) {
        const inv = lockedMap.get(`${recipient.id}:${req.cardId}`);
        const tradable = inv
          ? computeTradableQuantity(inv.quantity, inv.lockedQuantity, settings.allowTradeLastCopy)
          : 0;

        if (tradable < req.quantity) {
          throw new AppError(
            "El destinatario no posee suficientes copias intercambiables de las cartas solicitadas.",
            "INVALID_TRADE_STATE",
            422,
          );
        }
      }

      // Apply escrow lock on initiator's offered cards
      for (const offer of input.offeredCards) {
        const inv = lockedMap.get(`${initiatorUserId}:${offer.cardId}`)!;
        await tx
          .update(schema.userInventory)
          .set({ lockedQuantity: inv.lockedQuantity + offer.quantity })
          .where(
            and(
              eq(schema.userInventory.userId, initiatorUserId),
              eq(schema.userInventory.cardId, offer.cardId),
            ),
          );
      }

      const expiresAt = new Date(Date.now() + settings.tradeTtlHours * 60 * 60 * 1000);

      const createdTrades = await tx
        .insert(schema.trades)
        .values({
          initiatorUserId,
          recipientUserId: recipient.id,
          status: "PENDING",
          note: input.note,
          expiresAt,
        })
        .returning({ id: schema.trades.id });

      const trade = createdTrades[0];
      if (!trade) {
        throw new Error("Failed to create trade record");
      }

      await tx.insert(schema.tradeItems).values([
        ...input.offeredCards.map((c) => ({
          tradeId: trade.id,
          ownerUserId: initiatorUserId,
          cardId: c.cardId,
          quantity: c.quantity,
        })),
        ...input.requestedCards.map((c) => ({
          tradeId: trade.id,
          ownerUserId: recipient.id,
          cardId: c.cardId,
          quantity: c.quantity,
        })),
      ]);

      return { tradeId: trade.id };
    });
  }

  async acceptTradeAtomically(tradeId: string, actorUserId: string): Promise<{ accepted: true }> {
    const db = getDb();

    return db.transaction(async (tx) => {
      const tradeRows = await tx
        .select()
        .from(schema.trades)
        .where(eq(schema.trades.id, tradeId))
        .for("update");

      const trade = tradeRows[0];
      if (!trade) {
        throw new NotFoundError("Intercambio no encontrado");
      }

      if (trade.recipientUserId !== actorUserId) {
        throw new ForbiddenError("Solo el destinatario puede aceptar este intercambio.");
      }

      const status = trade.status as TradeStatus;
      if (!canTransitionTradeStatus(status, "ACCEPTED")) {
        throw new ConflictError(`El intercambio ya se encuentra en estado ${status}.`);
      }

      const now = new Date();
      if (trade.expiresAt <= now) {
        await releaseInitiatorEscrowTx(tx, trade.id, trade.initiatorUserId);
        await tx
          .update(schema.trades)
          .set({ status: "EXPIRED", resolvedAt: now })
          .where(eq(schema.trades.id, trade.id));
        throw new ConflictError("Este intercambio ha expirado y sus cartas fueron liberadas.");
      }

      const items = await tx
        .select()
        .from(schema.tradeItems)
        .where(eq(schema.tradeItems.tradeId, trade.id));

      const offered = items.filter((i) => i.ownerUserId === trade.initiatorUserId);
      const requested = items.filter((i) => i.ownerUserId === trade.recipientUserId);

      if (offered.length === 0 || requested.length === 0) {
        throw new AppError("Intercambio incompleto o corrupto.", "INVALID_TRADE_STATE", 422);
      }

      const settings = await getTradeSettingsTx(tx);

      // Acquire locks on ALL inventory rows for both users in deterministic sorted order
      const allKeys = sortInventoryLockKeys([
        ...offered.flatMap((i) => [
          { userId: trade.initiatorUserId, cardId: i.cardId },
          { userId: trade.recipientUserId, cardId: i.cardId },
        ]),
        ...requested.flatMap((i) => [
          { userId: trade.recipientUserId, cardId: i.cardId },
          { userId: trade.initiatorUserId, cardId: i.cardId },
        ]),
      ]);

      const invState = new Map<string, { quantity: number; lockedQuantity: number }>();
      for (const key of allKeys) {
        const rows = await tx
          .select({
            quantity: schema.userInventory.quantity,
            lockedQuantity: schema.userInventory.lockedQuantity,
          })
          .from(schema.userInventory)
          .where(
            and(
              eq(schema.userInventory.userId, key.userId),
              eq(schema.userInventory.cardId, key.cardId),
            ),
          )
          .for("update");
        invState.set(
          `${key.userId}:${key.cardId}`,
          rows[0] ?? { quantity: 0, lockedQuantity: 0 },
        );
      }

      // Verify initiator escrowed copies & recipient available copies
      for (const item of offered) {
        const st = invState.get(`${trade.initiatorUserId}:${item.cardId}`)!;
        if (st.lockedQuantity < item.quantity || st.quantity < item.quantity) {
          throw new ConflictError(
            "El iniciador ya no posee las cartas comprometidas para este intercambio.",
          );
        }
      }

      for (const item of requested) {
        const st = invState.get(`${trade.recipientUserId}:${item.cardId}`)!;
        const tradable = computeTradableQuantity(
          st.quantity,
          st.lockedQuantity,
          settings.allowTradeLastCopy,
        );
        if (tradable < item.quantity) {
          throw new AppError(
            settings.allowTradeLastCopy
              ? "No dispones de suficientes copias libres para aceptar este intercambio."
              : "No dispones de duplicados libres suficientes para aceptar este intercambio.",
            "INVALID_TRADE_STATE",
            422,
          );
        }
      }

      // Helper to apply delta on tracked state and persist inventory + movement
      const applySwapTransfer = async (
        fromUserId: string,
        toUserId: string,
        cardId: string,
        qty: number,
        releaseLockFromSender: boolean,
      ) => {
        const senderKey = `${fromUserId}:${cardId}`;
        const receiverKey = `${toUserId}:${cardId}`;
        const sender = invState.get(senderKey)!;
        const receiver = invState.get(receiverKey)!;

        const nextSenderQty = sender.quantity - qty;
        const nextSenderLocked = releaseLockFromSender
          ? Math.max(0, sender.lockedQuantity - qty)
          : sender.lockedQuantity;
        sender.quantity = nextSenderQty;
        sender.lockedQuantity = nextSenderLocked;

        await tx
          .update(schema.userInventory)
          .set({ quantity: nextSenderQty, lockedQuantity: nextSenderLocked })
          .where(
            and(eq(schema.userInventory.userId, fromUserId), eq(schema.userInventory.cardId, cardId)),
          );

        await tx.insert(schema.inventoryMovements).values({
          userId: fromUserId,
          cardId,
          delta: -qty,
          balanceAfter: nextSenderQty,
          movementType: "TRADE_OUT",
          referenceType: "TRADE",
          referenceId: trade.id,
        });

        const nextReceiverQty = receiver.quantity + qty;
        receiver.quantity = nextReceiverQty;

        await tx
          .insert(schema.userInventory)
          .values({
            userId: toUserId,
            cardId,
            quantity: nextReceiverQty,
            lockedQuantity: 0,
            firstAcquiredAt: now,
            lastAcquiredAt: now,
          })
          .onConflictDoUpdate({
            target: [schema.userInventory.userId, schema.userInventory.cardId],
            set: {
              quantity: nextReceiverQty,
              lastAcquiredAt: now,
            },
          });

        await tx.insert(schema.inventoryMovements).values({
          userId: toUserId,
          cardId,
          delta: qty,
          balanceAfter: nextReceiverQty,
          movementType: "TRADE_IN",
          referenceType: "TRADE",
          referenceId: trade.id,
        });
      };

      for (const item of offered) {
        await applySwapTransfer(
          trade.initiatorUserId,
          trade.recipientUserId,
          item.cardId,
          item.quantity,
          true,
        );
      }

      for (const item of requested) {
        await applySwapTransfer(
          trade.recipientUserId,
          trade.initiatorUserId,
          item.cardId,
          item.quantity,
          false,
        );
      }

      await tx
        .update(schema.trades)
        .set({ status: "ACCEPTED", resolvedAt: now })
        .where(eq(schema.trades.id, trade.id));

      // Update stats & achievements for both collectors atomically
      await refreshUserStatsTx(tx, trade.initiatorUserId);
      await refreshUserStatsTx(tx, trade.recipientUserId);
      await evaluateUserAchievementsTx(tx, trade.initiatorUserId);
      await evaluateUserAchievementsTx(tx, trade.recipientUserId);

      return { accepted: true };
    });
  }

  async resolveWithoutSwapAtomically(
    tradeId: string,
    actorUserId: string,
    targetStatus: "REJECTED" | "CANCELLED",
  ): Promise<{ status: "REJECTED" | "CANCELLED" }> {
    const db = getDb();

    return db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(schema.trades)
        .where(eq(schema.trades.id, tradeId))
        .for("update");

      const trade = rows[0];
      if (!trade) {
        throw new NotFoundError("Intercambio no encontrado");
      }

      if (targetStatus === "REJECTED" && trade.recipientUserId !== actorUserId) {
        throw new ForbiddenError("Solo el destinatario puede rechazar este intercambio.");
      }

      if (targetStatus === "CANCELLED" && trade.initiatorUserId !== actorUserId) {
        throw new ForbiddenError("Solo el creador puede cancelar este intercambio.");
      }

      const currentStatus = trade.status as TradeStatus;
      if (!canTransitionTradeStatus(currentStatus, targetStatus)) {
        throw new ConflictError(`El intercambio ya se encuentra en estado ${currentStatus}.`);
      }

      await releaseInitiatorEscrowTx(tx, trade.id, trade.initiatorUserId);

      await tx
        .update(schema.trades)
        .set({ status: targetStatus, resolvedAt: new Date() })
        .where(eq(schema.trades.id, trade.id));

      return { status: targetStatus };
    });
  }

  async listTradesForUser(userId: string, statusFilter?: TradeStatus): Promise<TradeDto[]> {
    await this.expireStaleTradesForUser(userId);
    const db = getDb();

    const conditions = [
      or(eq(schema.trades.initiatorUserId, userId), eq(schema.trades.recipientUserId, userId)),
    ];
    if (statusFilter) {
      conditions.push(eq(schema.trades.status, statusFilter));
    }

    const tradeRows = await db
      .select()
      .from(schema.trades)
      .where(and(...conditions))
      .orderBy(desc(schema.trades.createdAt))
      .limit(50);

    if (tradeRows.length === 0) {
      return [];
    }

    const tradeIds = tradeRows.map((t) => t.id);
    const userIds = Array.from(
      new Set(tradeRows.flatMap((t) => [t.initiatorUserId, t.recipientUserId])),
    );

    const [userRows, itemRows] = await Promise.all([
      db
        .select({
          id: schema.users.id,
          username: schema.users.username,
          displayName: schema.users.displayName,
          avatarUrl: schema.users.avatarUrl,
        })
        .from(schema.users)
        .where(inArray(schema.users.id, userIds)),
      db
        .select({
          tradeId: schema.tradeItems.tradeId,
          ownerUserId: schema.tradeItems.ownerUserId,
          quantity: schema.tradeItems.quantity,
          cardId: schema.cards.id,
          code: schema.cards.code,
          name: schema.cards.name,
          frontImageUrl: schema.cards.frontImageUrl,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityColorHex: schema.rarities.colorHex,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
        })
        .from(schema.tradeItems)
        .innerJoin(schema.cards, eq(schema.tradeItems.cardId, schema.cards.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
        .where(inArray(schema.tradeItems.tradeId, tradeIds)),
    ]);

    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return tradeRows.map((trade) => {
      const items = itemRows.filter((i) => i.tradeId === trade.id);
      const toDto = (row: (typeof itemRows)[number]): TradeCardItemDto => ({
        cardId: row.cardId,
        code: row.code,
        name: row.name,
        rarityCode: row.rarityCode as RarityCode,
        rarityName: row.rarityName,
        rarityColorHex: row.rarityColorHex,
        categoryCode: row.categoryCode,
        categoryName: row.categoryName,
        frontImageUrl: row.frontImageUrl,
        quantity: row.quantity,
      });

      const initiator = userMap.get(trade.initiatorUserId) ?? {
        id: trade.initiatorUserId,
        username: "usuario",
        displayName: "Coleccionista",
        avatarUrl: null,
      };
      const recipient = userMap.get(trade.recipientUserId) ?? {
        id: trade.recipientUserId,
        username: "usuario",
        displayName: "Coleccionista",
        avatarUrl: null,
      };

      return {
        id: trade.id,
        status: trade.status as TradeStatus,
        note: trade.note,
        expiresAt: trade.expiresAt.toISOString(),
        resolvedAt: trade.resolvedAt ? trade.resolvedAt.toISOString() : null,
        createdAt: trade.createdAt.toISOString(),
        direction: trade.recipientUserId === userId ? "INCOMING" : "OUTGOING",
        initiator,
        recipient,
        offeredCards: items.filter((i) => i.ownerUserId === trade.initiatorUserId).map(toDto),
        requestedCards: items.filter((i) => i.ownerUserId === trade.recipientUserId).map(toDto),
      };
    });
  }
}

export const tradesRepository = new DrizzleTradesRepository();
