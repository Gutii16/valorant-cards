import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import type {
  InventoryCardEntry,
  InventoryMovementDto,
  InventoryMovementType,
} from "@/modules/inventory/domain/types";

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
}

export const inventoryRepository = new DrizzleInventoryRepository();
