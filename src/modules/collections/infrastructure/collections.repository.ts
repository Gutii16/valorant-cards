import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import type {
  CollectionDetailDto,
  CollectionOverview,
  CollectionSlotItem,
} from "@/modules/collections/domain/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function emptyRarityCounts(): Record<RarityCode, number> {
  return {
    COMMON: 0,
    UNCOMMON: 0,
    RARE: 0,
    EPIC: 0,
    LEGENDARY: 0,
  };
}

export class DrizzleCollectionsRepository {
  async listCollectionsWithSlots(userId: string | null): Promise<{
    collections: CollectionOverview[];
    slots: CollectionSlotItem[];
  }> {
    const db = getDb();

    const collectionRows = await db
      .select({
        id: schema.collections.id,
        slug: schema.collections.slug,
        name: schema.collections.name,
        description: schema.collections.description,
        season: schema.collections.season,
        coverImageUrl: schema.collections.coverImageUrl,
        countsForMainAlbum: schema.collections.countsForMainAlbum,
      })
      .from(schema.collections)
      .where(and(eq(schema.collections.isActive, true), isNull(schema.collections.deletedAt)))
      .orderBy(asc(schema.collections.season), asc(schema.collections.name));

    const slotRows = await db
      .select({
        collectionId: schema.collectionCards.collectionId,
        slotNumber: schema.collectionCards.slotNumber,
        cardId: schema.cards.id,
        cardCode: schema.cards.code,
        cardName: schema.cards.name,
        cardDescription: schema.cards.description,
        cardSubcategory: schema.cards.subcategory,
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
      .from(schema.collectionCards)
      .innerJoin(schema.collections, eq(schema.collectionCards.collectionId, schema.collections.id))
      .innerJoin(schema.cards, eq(schema.collectionCards.cardId, schema.cards.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(
          eq(schema.collections.isActive, true),
          isNull(schema.collections.deletedAt),
          eq(schema.cards.isActive, true),
          isNull(schema.cards.deletedAt),
        ),
      )
      .orderBy(asc(schema.collectionCards.slotNumber));

    const inventoryByCardId = new Map<
      string,
      { quantity: number; firstAcquiredAt: Date }
    >();

    if (userId) {
      const invRows = await db
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
          firstAcquiredAt: schema.userInventory.firstAcquiredAt,
        })
        .from(schema.userInventory)
        .where(eq(schema.userInventory.userId, userId));

      for (const inv of invRows) {
        if (inv.quantity > 0) {
          inventoryByCardId.set(inv.cardId, {
            quantity: inv.quantity,
            firstAcquiredAt: inv.firstAcquiredAt,
          });
        }
      }
    }

    const collectionMap = new Map(
      collectionRows.map((col) => [
        col.id,
        {
          ...col,
          totalCards: 0,
          discoveredCount: userId ? 0 : null,
          rarityCounts: emptyRarityCounts(),
        },
      ]),
    );

    const slots: CollectionSlotItem[] = [];

    for (const row of slotRows) {
      const col = collectionMap.get(row.collectionId);
      if (!col) continue;

      const rarityCode = row.rarityCode as RarityCode;
      col.totalCards += 1;
      col.rarityCounts[rarityCode] = (col.rarityCounts[rarityCode] ?? 0) + 1;

      const inv = inventoryByCardId.get(row.cardId);
      const quantity = inv?.quantity ?? 0;
      const discovered = quantity > 0;
      if (discovered && col.discoveredCount !== null) {
        col.discoveredCount += 1;
      }

      slots.push({
        slotNumber: row.slotNumber,
        collectionId: col.id,
        collectionSlug: col.slug,
        collectionName: col.name,
        discovered,
        quantity,
        duplicates: Math.max(0, quantity - 1),
        firstAcquiredAt: inv ? inv.firstAcquiredAt.toISOString() : null,
        card: {
          id: row.cardId,
          code: row.cardCode,
          name: row.cardName,
          description: row.cardDescription,
          subcategory: row.cardSubcategory,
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
            code: rarityCode,
            name: row.rarityName,
            rankOrder: row.rarityRankOrder,
            colorHex: row.rarityColorHex,
            effectStyle: row.rarityEffectStyle,
          },
        },
      });
    }

    const collections: CollectionOverview[] = Array.from(collectionMap.values()).map((col) => ({
      id: col.id,
      slug: col.slug,
      name: col.name,
      description: col.description,
      season: col.season,
      coverImageUrl: col.coverImageUrl,
      countsForMainAlbum: col.countsForMainAlbum,
      totalCards: col.totalCards,
      discoveredCount: col.discoveredCount,
      completionPct:
        col.discoveredCount === null
          ? null
          : col.totalCards === 0
            ? 0
            : Number(((col.discoveredCount / col.totalCards) * 100).toFixed(1)),
      rarityCounts: col.rarityCounts,
    }));

    return { collections, slots };
  }

  /**
   * Targeted SQL query for a single collection by UUID or slug.
   * Avoids scanning unrelated collections/seasons as the catalog scales.
   */
  async getCollectionDetail(
    idOrSlug: string,
    userId: string | null,
  ): Promise<CollectionDetailDto | null> {
    const db = getDb();
    const normalized = idOrSlug.trim();
    const isUuid = UUID_REGEX.test(normalized);

    const colRows = await db
      .select({
        id: schema.collections.id,
        slug: schema.collections.slug,
        name: schema.collections.name,
        description: schema.collections.description,
        season: schema.collections.season,
        coverImageUrl: schema.collections.coverImageUrl,
        countsForMainAlbum: schema.collections.countsForMainAlbum,
      })
      .from(schema.collections)
      .where(
        and(
          isUuid ? eq(schema.collections.id, normalized) : eq(schema.collections.slug, normalized),
          eq(schema.collections.isActive, true),
          isNull(schema.collections.deletedAt),
        ),
      )
      .limit(1);

    const col = colRows[0];
    if (!col) {
      return null;
    }

    const slotRows = await db
      .select({
        slotNumber: schema.collectionCards.slotNumber,
        cardId: schema.cards.id,
        cardCode: schema.cards.code,
        cardName: schema.cards.name,
        cardDescription: schema.cards.description,
        cardSubcategory: schema.cards.subcategory,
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
      .from(schema.collectionCards)
      .innerJoin(schema.cards, eq(schema.collectionCards.cardId, schema.cards.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(
          eq(schema.collectionCards.collectionId, col.id),
          eq(schema.cards.isActive, true),
          isNull(schema.cards.deletedAt),
        ),
      )
      .orderBy(asc(schema.collectionCards.slotNumber));

    const inventoryByCardId = new Map<string, { quantity: number; firstAcquiredAt: Date }>();
    if (userId && slotRows.length > 0) {
      const cardIds = slotRows.map((r) => r.cardId);
      const invRows = await db
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
          firstAcquiredAt: schema.userInventory.firstAcquiredAt,
        })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, userId),
            inArray(schema.userInventory.cardId, cardIds),
          ),
        );

      for (const inv of invRows) {
        if (inv.quantity > 0) {
          inventoryByCardId.set(inv.cardId, {
            quantity: inv.quantity,
            firstAcquiredAt: inv.firstAcquiredAt,
          });
        }
      }
    }

    const rarityCounts = emptyRarityCounts();
    let discoveredCount = 0;

    const slots: CollectionSlotItem[] = slotRows.map((row) => {
      const rarityCode = row.rarityCode as RarityCode;
      rarityCounts[rarityCode] = (rarityCounts[rarityCode] ?? 0) + 1;
      const inv = inventoryByCardId.get(row.cardId);
      const quantity = inv?.quantity ?? 0;
      const discovered = quantity > 0;
      if (discovered) discoveredCount += 1;

      return {
        slotNumber: row.slotNumber,
        collectionId: col.id,
        collectionSlug: col.slug,
        collectionName: col.name,
        discovered,
        quantity,
        duplicates: Math.max(0, quantity - 1),
        firstAcquiredAt: inv ? inv.firstAcquiredAt.toISOString() : null,
        card: {
          id: row.cardId,
          code: row.cardCode,
          name: row.cardName,
          description: row.cardDescription,
          subcategory: row.cardSubcategory,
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
            code: rarityCode,
            name: row.rarityName,
            rankOrder: row.rarityRankOrder,
            colorHex: row.rarityColorHex,
            effectStyle: row.rarityEffectStyle,
          },
        },
      };
    });

    const totalCards = slots.length;
    return {
      collection: {
        ...col,
        totalCards,
        discoveredCount: userId ? discoveredCount : null,
        completionPct:
          userId === null
            ? null
            : totalCards === 0
              ? 0
              : Number(((discoveredCount / totalCards) * 100).toFixed(1)),
        rarityCounts,
      },
      slots,
    };
  }
}

export const collectionsRepository = new DrizzleCollectionsRepository();
