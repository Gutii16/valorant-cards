import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { TtlMemoryCache } from "@/lib/cache/ttl-cache";
import { getDb, schema } from "@/lib/db/client";
import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import type {
  CardCatalogItem,
  CardCatalogQuery,
  CardCategoryDto,
  CardDetailDto,
  RarityDto,
} from "@/modules/cards/domain/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categoriesCache = new TtlMemoryCache<CardCategoryDto[]>(10 * 60 * 1000);
const raritiesCache = new TtlMemoryCache<RarityDto[]>(10 * 60 * 1000);
const catalogPageCache = new TtlMemoryCache<{ items: CardCatalogItem[]; total: number }>(
  5 * 60 * 1000,
);

export class DrizzleCardsRepository {
  async listActiveCategories(): Promise<CardCategoryDto[]> {
    return categoriesCache.getOrLoad("active-categories", async () => {
      const db = getDb();
      const rows = await db
        .select({
          id: schema.cardCategories.id,
          code: schema.cardCategories.code,
          name: schema.cardCategories.name,
          description: schema.cardCategories.description,
          icon: schema.cardCategories.icon,
          sortOrder: schema.cardCategories.sortOrder,
        })
        .from(schema.cardCategories)
        .where(eq(schema.cardCategories.isActive, true))
        .orderBy(asc(schema.cardCategories.sortOrder), asc(schema.cardCategories.name));

      return rows.map((row) => ({
        ...row,
        code: row.code as CardCategoryCode,
      }));
    });
  }

  async listActiveRarities(): Promise<RarityDto[]> {
    return raritiesCache.getOrLoad("active-rarities", async () => {
      const db = getDb();
      const rows = await db
        .select({
          id: schema.rarities.id,
          code: schema.rarities.code,
          name: schema.rarities.name,
          rankOrder: schema.rarities.rankOrder,
          defaultWeightBps: schema.rarities.defaultWeightBps,
          colorHex: schema.rarities.colorHex,
          effectStyle: schema.rarities.effectStyle,
          xpNewCard: schema.rarities.xpNewCard,
          xpDuplicate: schema.rarities.xpDuplicate,
        })
        .from(schema.rarities)
        .where(eq(schema.rarities.isActive, true))
        .orderBy(asc(schema.rarities.rankOrder));

      return rows.map((row) => ({
        ...row,
        code: row.code as RarityCode,
        probabilityPct: Number((row.defaultWeightBps / 100).toFixed(2)),
      }));
    });
  }

  async listCatalogCards(
    query: CardCatalogQuery,
  ): Promise<{ items: CardCatalogItem[]; total: number }> {
    const cacheKey = !query.q
      ? `catalog:${query.category ?? ""}:${query.rarity ?? ""}:${query.collection ?? ""}:${query.sort}:${query.order}:${query.page}:${query.pageSize}`
      : null;
    if (cacheKey) {
      return catalogPageCache.getOrLoad(cacheKey, () => this.fetchCatalogCardsFromDb(query));
    }
    return this.fetchCatalogCardsFromDb(query);
  }

  private async fetchCatalogCardsFromDb(
    query: CardCatalogQuery,
  ): Promise<{ items: CardCatalogItem[]; total: number }> {
    const db = getDb();
    const conditions: SQL[] = [
      eq(schema.cards.isActive, true),
      isNull(schema.cards.deletedAt),
      eq(schema.cardCategories.isActive, true),
      eq(schema.rarities.isActive, true),
    ];

    if (query.category) {
      conditions.push(eq(schema.cardCategories.code, query.category));
    }

    if (query.rarity) {
      conditions.push(eq(schema.rarities.code, query.rarity));
    }

    if (query.q && query.q.length > 0) {
      const pattern = `%${query.q}%`;
      const searchCond = or(
        ilike(schema.cards.name, pattern),
        ilike(schema.cards.code, pattern),
        ilike(schema.cards.description, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    if (query.collection) {
      const colMatch = UUID_REGEX.test(query.collection)
        ? eq(schema.collections.id, query.collection)
        : eq(schema.collections.slug, query.collection);
      conditions.push(
        sql`EXISTS (
          SELECT 1
          FROM ${schema.collectionCards}
          INNER JOIN ${schema.collections} ON ${schema.collections.id} = ${schema.collectionCards.collectionId}
          WHERE ${schema.collectionCards.cardId} = ${schema.cards.id}
            AND ${schema.collections.deletedAt} IS NULL
            AND ${schema.collections.isActive} = TRUE
            AND ${colMatch}
        )`,
      );
    }

    const whereClause = and(...conditions);

    const countRows = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.cards)
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(whereClause);

    const total = countRows[0]?.count ?? 0;
    const offset = (query.page - 1) * query.pageSize;

    const orderDir = query.order === "desc" ? desc : asc;
    const orderByClauses =
      query.sort === "rarity"
        ? [orderDir(schema.rarities.rankOrder), asc(schema.cards.name)]
        : query.sort === "category"
          ? [orderDir(schema.cardCategories.sortOrder), asc(schema.cards.name)]
          : query.sort === "published_at"
            ? [orderDir(schema.cards.publishedAt), asc(schema.cards.name)]
            : [orderDir(schema.cards.name), asc(schema.cards.code)];

    const rows = await db
      .select({
        id: schema.cards.id,
        code: schema.cards.code,
        name: schema.cards.name,
        description: schema.cards.description,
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
      .from(schema.cards)
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(whereClause)
      .orderBy(...orderByClauses)
      .limit(query.pageSize)
      .offset(offset);

    const items: CardCatalogItem[] = rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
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
    }));

    return { items, total };
  }

  async getCardDetailById(cardId: string): Promise<CardDetailDto | null> {
    if (!UUID_REGEX.test(cardId)) {
      return null;
    }

    const db = getDb();
    const rows = await db
      .select({
        id: schema.cards.id,
        code: schema.cards.code,
        name: schema.cards.name,
        description: schema.cards.description,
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
      .from(schema.cards)
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(
          eq(schema.cards.id, cardId),
          eq(schema.cards.isActive, true),
          isNull(schema.cards.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const colRows = await db
      .select({
        id: schema.collections.id,
        slug: schema.collections.slug,
        name: schema.collections.name,
        season: schema.collections.season,
        slotNumber: schema.collectionCards.slotNumber,
      })
      .from(schema.collectionCards)
      .innerJoin(schema.collections, eq(schema.collectionCards.collectionId, schema.collections.id))
      .where(
        and(
          eq(schema.collectionCards.cardId, cardId),
          eq(schema.collections.isActive, true),
          isNull(schema.collections.deletedAt),
        ),
      )
      .orderBy(asc(schema.collections.season), asc(schema.collectionCards.slotNumber));

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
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
      collections: colRows,
    };
  }
}

export const cardsRepository = new DrizzleCardsRepository();
