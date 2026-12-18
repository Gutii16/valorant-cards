import { and, eq, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { recordAuditLog } from "@/modules/admin/infrastructure/audit.repository";

export interface DeleteUserProfileParams {
  targetUserId: string;
  actorUserId: string | null;
  reason: string;
  ipHash: string | null;
  requestId: string;
  forbidDeletingAdmin?: boolean;
}

export interface DeleteUserProfileResult {
  deletedUserId: string;
  username: string;
  displayName: string;
  twitchId: string;
}

/**
 * Permanently and atomically deletes a user profile and all associated records
 * in FK-safe order, while safely releasing any cards locked by trade partners
 * in pending trades and preserving an immutable audit record.
 */
export async function deleteUserProfileAtomically(
  params: DeleteUserProfileParams,
): Promise<DeleteUserProfileResult> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const userRows = await tx
      .select({
        id: schema.users.id,
        twitchId: schema.users.twitchId,
        username: schema.users.username,
        displayName: schema.users.displayName,
      })
      .from(schema.users)
      .where(eq(schema.users.id, params.targetUserId))
      .for("update");

    const target = userRows[0];
    if (!target) {
      throw new NotFoundError("Perfil de usuario no encontrado.");
    }

    if (params.forbidDeletingAdmin) {
      const adminRole = await tx
        .select({ id: schema.userRoles.id })
        .from(schema.userRoles)
        .where(
          and(
            eq(schema.userRoles.userId, target.id),
            eq(schema.userRoles.role, "ADMIN"),
          ),
        )
        .limit(1);

      if (adminRole[0]) {
        throw new ForbiddenError("No se puede eliminar una cuenta con rol ADMIN.");
      }
    }

    // 0. Enable transaction-local erasure flag so immutable ledger triggers permit GDPR/admin deletion
    await tx.execute(sql`SELECT set_config('app.allow_user_erasure', 'on', true)`);

    // 1. Find all trades involving this user; unlock partner inventory for any PENDING trades
    const userTrades = await tx
      .select({
        id: schema.trades.id,
        status: schema.trades.status,
      })
      .from(schema.trades)
      .where(
        or(
          eq(schema.trades.initiatorUserId, target.id),
          eq(schema.trades.recipientUserId, target.id),
        ),
      );

    if (userTrades.length > 0) {
      const allTradeIds = userTrades.map((t) => t.id);
      const pendingTradeIds = userTrades.filter((t) => t.status === "PENDING").map((t) => t.id);

      if (pendingTradeIds.length > 0) {
        const partnerItems = await tx
          .select({
            ownerUserId: schema.tradeItems.ownerUserId,
            cardId: schema.tradeItems.cardId,
            quantity: schema.tradeItems.quantity,
          })
          .from(schema.tradeItems)
          .where(inArray(schema.tradeItems.tradeId, pendingTradeIds));

        for (const item of partnerItems) {
          if (item.ownerUserId === target.id) continue;
          await tx
            .update(schema.userInventory)
            .set({
              lockedQuantity: sql`GREATEST(0, ${schema.userInventory.lockedQuantity} - ${item.quantity})`,
            })
            .where(
              and(
                eq(schema.userInventory.userId, item.ownerUserId),
                eq(schema.userInventory.cardId, item.cardId),
              ),
            );
        }
      }

      await tx.delete(schema.tradeItems).where(inArray(schema.tradeItems.tradeId, allTradeIds));
      await tx.delete(schema.trades).where(inArray(schema.trades.id, allTradeIds));
    }

    // 2. Delete pack opening items, vouchers, and pack openings
    const openings = await tx
      .select({ id: schema.packOpenings.id })
      .from(schema.packOpenings)
      .where(eq(schema.packOpenings.userId, target.id));

    if (openings.length > 0) {
      const openingIds = openings.map((o) => o.id);
      await tx
        .delete(schema.packOpeningItems)
        .where(inArray(schema.packOpeningItems.packOpeningId, openingIds));
    }

    await tx.delete(schema.userPackVouchers).where(eq(schema.userPackVouchers.userId, target.id));
    await tx.delete(schema.packOpenings).where(eq(schema.packOpenings.userId, target.id));

    // 3. Delete inventory movements, inventory, wallet ledger, wallet account, and event claims
    await tx.delete(schema.inventoryMovements).where(eq(schema.inventoryMovements.userId, target.id));
    await tx.delete(schema.userInventory).where(eq(schema.userInventory.userId, target.id));
    await tx.delete(schema.walletTransactions).where(eq(schema.walletTransactions.userId, target.id));
    await tx.delete(schema.walletAccounts).where(eq(schema.walletAccounts.userId, target.id));
    await tx.delete(schema.eventClaims).where(eq(schema.eventClaims.userId, target.id));

    // 4. Preserve audit_logs history by detaching actor reference if any
    await tx
      .update(schema.auditLogs)
      .set({ actorUserId: null })
      .where(eq(schema.auditLogs.actorUserId, target.id));

    // 5. Delete canonical user row (cascades sessions, roles, stats, achievements)
    await tx.delete(schema.users).where(eq(schema.users.id, target.id));

    // 6. Record immutable audit entry
    await recordAuditLog(
      {
        actorUserId: params.actorUserId === target.id ? null : params.actorUserId,
        action: "USER_DELETE",
        entityType: "USER",
        entityId: target.id,
        reason: params.reason,
        beforeState: {
          twitchId: target.twitchId,
          username: target.username,
          displayName: target.displayName,
        },
        afterState: { deleted: true },
        ipHash: params.ipHash,
        requestId: params.requestId,
      },
      tx,
    );

    return {
      deletedUserId: target.id,
      username: target.username,
      displayName: target.displayName,
      twitchId: target.twitchId,
    };
  });
}
