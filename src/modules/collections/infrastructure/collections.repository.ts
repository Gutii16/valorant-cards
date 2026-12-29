import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { TtlMemoryCache, type ICacheStore } from "@/lib/cache/ttl-cache";
import { getDb, schema } from "@/lib/db/client";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import {
  mergeCatalogWithUserInventory,
  type ICollectionsRepository,
  type IStaticCollectionsCatalogReader,
  type IUserCollectionInventoryReader,
  type StaticCollectionsCatalog,
  type UserInventorySnapshot,
} from "@/modules/collections/domain/repository";
import type {
  CollectionDetailDto,
  CollectionOverview,
  CollectionSlotItem,
} from "@/modules/collections/domain/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATALOG_CACHE_KEY = "collections:static-catalog:v1";
const CATALOG_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min (slashes Supabase Postgres egress by >95%)

/**
 * Single Responsibility: loads and caches the immutable catalog of active
 * collections + card slots from PostgreSQL.
 */
export class CachedDrizzleStaticCatalogReader implements IStaticCollectionsCatalogReader {
  constructor(
    private readonly cache: ICacheStore<StaticCollectionsCatalog> = new TtlMemoryCache(
      CATALOG_CACHE_TTL_MS,
    ),
  ) {}

  invalidateCatalog(): void {
    this.cache.invalidate(CATALOG_CACHE_KEY);
  }

  async getStaticCatalog(): Promise<StaticCollectionsCatalog> {
    return this.cache.getOrLoad(CATALOG_CACHE_KEY, async () => {
      const db = getDb();

      const [collectionRows, slotRows] = await Promise.all([
        db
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
          .orderBy(asc(schema.collections.season), asc(schema.collections.name)),
        db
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
          .innerJoin(
            schema.collections,
            eq(schema.collectionCards.collectionId, schema.collections.id),
          )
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
          .orderBy(asc(schema.collectionCards.slotNumber)),
      ]);

      return {
        collections: collectionRows,
        slots: slotRows.map((row) => ({
          collectionId: row.collectionId,
          slotNumber: row.slotNumber,
          cardId: row.cardId,
          cardCode: row.cardCode,
          cardName: row.cardName,
          cardDescription: row.cardDescription,
          cardSubcategory: row.cardSubcategory,
          frontImageUrl: row.frontImageUrl,
          backImageUrl: row.backImageUrl,
          season: row.season,
          publishedAtIso: row.publishedAt.toISOString(),
          countsForMainAlbum: row.countsForMainAlbum,
          metadata:
            row.metadata && typeof row.metadata === "object"
              ? (row.metadata as Record<string, unknown>)
              : {},
          categoryId: row.categoryId,
          categoryCode: row.categoryCode as CardCategoryCode,
          categoryName: row.categoryName,
          categoryIcon: row.categoryIcon,
          rarityId: row.rarityId,
          rarityCode: row.rarityCode as RarityCode,
          rarityName: row.rarityName,
          rarityRankOrder: row.rarityRankOrder,
          rarityColorHex: row.rarityColorHex,
          rarityEffectStyle: row.rarityEffectStyle,
        })),
      };
    });
  }
}

/**
 * Single Responsibility: fetches only the lightweight per-user inventory rows.
 */
export class DrizzleUserCollectionInventoryReader implements IUserCollectionInventoryReader {
  async getUserInventoryMap(
    userId: string,
    cardIds?: readonly string[],
  ): Promise<Map<string, UserInventorySnapshot>> {
    const db = getDb();
    const whereClause =
      cardIds && cardIds.length > 0
        ? and(
            eq(schema.userInventory.userId, userId),
            inArray(schema.userInventory.cardId, [...cardIds]),
          )
        : eq(schema.userInventory.userId, userId);

    const invRows = await db
      .select({
        cardId: schema.userInventory.cardId,
        quantity: schema.userInventory.quantity,
        firstAcquiredAt: schema.userInventory.firstAcquiredAt,
      })
      .from(schema.userInventory)
      .where(whereClause);

    const map = new Map<string, UserInventorySnapshot>();
    for (const inv of invRows) {
      if (inv.quantity > 0) {
        map.set(inv.cardId, {
          quantity: inv.quantity,
          firstAcquiredAtIso: inv.firstAcquiredAt.toISOString(),
        });
      }
    }
    return map;
  }
}

/**
 * Dependency Inversion: depends on IStaticCollectionsCatalogReader &
 * IUserCollectionInventoryReader abstractions instead of raw SQL directly.
 */
export class DrizzleCollectionsRepository implements ICollectionsRepository {
  constructor(
    private readonly catalogReader: IStaticCollectionsCatalogReader = new CachedDrizzleStaticCatalogReader(),
    private readonly inventoryReader: IUserCollectionInventoryReader = new DrizzleUserCollectionInventoryReader(),
  ) {}

  invalidateCatalogCache(): void {
    this.catalogReader.invalidateCatalog();
  }

  async listCollectionsWithSlots(userId: string | null): Promise<{
    collections: CollectionOverview[];
    slots: CollectionSlotItem[];
  }> {
    const [catalog, inventoryMap] = await Promise.all([
      this.catalogReader.getStaticCatalog(),
      userId ? this.inventoryReader.getUserInventoryMap(userId) : Promise.resolve(null),
    ]);

    return mergeCatalogWithUserInventory(catalog, inventoryMap);
  }

  async getCollectionDetail(
    idOrSlug: string,
    userId: string | null,
  ): Promise<CollectionDetailDto | null> {
    const normalized = idOrSlug.trim();
    const isUuid = UUID_REGEX.test(normalized);
    const catalog = await this.catalogReader.getStaticCatalog();

    const targetCol = catalog.collections.find((c) =>
      isUuid ? c.id === normalized : c.slug === normalized,
    );
    if (!targetCol) {
      return null;
    }

    const colSlots = catalog.slots.filter((s) => s.collectionId === targetCol.id);
    const cardIds = colSlots.map((s) => s.cardId);
    const inventoryMap =
      userId && cardIds.length > 0
        ? await this.inventoryReader.getUserInventoryMap(userId, cardIds)
        : userId
          ? new Map<string, UserInventorySnapshot>()
          : null;

    const merged = mergeCatalogWithUserInventory(
      { collections: [targetCol], slots: colSlots },
      inventoryMap,
    );
    const collection = merged.collections[0];
    if (!collection) return null;

    return { collection, slots: merged.slots };
  }
}

export const collectionsRepository = new DrizzleCollectionsRepository();
