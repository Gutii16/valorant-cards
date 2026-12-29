import type { CardCategoryCode, RarityCode } from "@/modules/cards/domain/rarities";
import type {
  CollectionDetailDto,
  CollectionOverview,
  CollectionSlotItem,
} from "@/modules/collections/domain/types";

export interface StaticCollectionRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  season: string;
  coverImageUrl: string | null;
  countsForMainAlbum: boolean;
}

export interface StaticSlotRow {
  collectionId: string;
  slotNumber: number;
  cardId: string;
  cardCode: string;
  cardName: string;
  cardDescription: string;
  cardSubcategory: string | null;
  frontImageUrl: string;
  backImageUrl: string | null;
  season: string;
  publishedAtIso: string;
  countsForMainAlbum: boolean;
  metadata: Record<string, unknown>;
  categoryId: string;
  categoryCode: CardCategoryCode;
  categoryName: string;
  categoryIcon: string;
  rarityId: string;
  rarityCode: RarityCode;
  rarityName: string;
  rarityRankOrder: number;
  rarityColorHex: string;
  rarityEffectStyle: string;
}

export interface StaticCollectionsCatalog {
  collections: StaticCollectionRow[];
  slots: StaticSlotRow[];
}

export interface UserInventorySnapshot {
  quantity: number;
  firstAcquiredAtIso: string;
}

/** Interface Segregation: static catalog reader (heavily cacheable). */
export interface IStaticCollectionsCatalogReader {
  getStaticCatalog(): Promise<StaticCollectionsCatalog>;
  invalidateCatalog(): void;
}

/** Interface Segregation: per-user lightweight inventory reader. */
export interface IUserCollectionInventoryReader {
  getUserInventoryMap(
    userId: string,
    cardIds?: readonly string[],
  ): Promise<Map<string, UserInventorySnapshot>>;
}

/** High-level repository contract (Dependency Inversion). */
export interface ICollectionsRepository {
  listCollectionsWithSlots(userId: string | null): Promise<{
    collections: CollectionOverview[];
    slots: CollectionSlotItem[];
  }>;
  getCollectionDetail(idOrSlug: string, userId: string | null): Promise<CollectionDetailDto | null>;
}

function emptyRarityCounts(): Record<RarityCode, number> {
  return {
    COMMON: 0,
    UNCOMMON: 0,
    RARE: 0,
    EPIC: 0,
    LEGENDARY: 0,
  };
}

/**
 * Single Responsibility: pure domain merger combining static catalog slots
 * with a user's owned inventory snapshot (zero database coupling).
 */
export function mergeCatalogWithUserInventory(
  catalog: StaticCollectionsCatalog,
  inventoryByCardId: Map<string, UserInventorySnapshot> | null,
): {
  collections: CollectionOverview[];
  slots: CollectionSlotItem[];
} {
  const hasUser = inventoryByCardId !== null;
  const collectionMap = new Map(
    catalog.collections.map((col) => [
      col.id,
      {
        ...col,
        totalCards: 0,
        discoveredCount: hasUser ? 0 : null,
        rarityCounts: emptyRarityCounts(),
      },
    ]),
  );

  const slots: CollectionSlotItem[] = [];

  for (const row of catalog.slots) {
    const col = collectionMap.get(row.collectionId);
    if (!col) continue;

    col.totalCards += 1;
    col.rarityCounts[row.rarityCode] = (col.rarityCounts[row.rarityCode] ?? 0) + 1;

    const inv = inventoryByCardId?.get(row.cardId);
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
      firstAcquiredAt: inv ? inv.firstAcquiredAtIso : null,
      card: {
        id: row.cardId,
        code: row.cardCode,
        name: row.cardName,
        description: row.cardDescription,
        subcategory: row.cardSubcategory,
        frontImageUrl: row.frontImageUrl,
        backImageUrl: row.backImageUrl,
        season: row.season,
        publishedAt: row.publishedAtIso,
        countsForMainAlbum: row.countsForMainAlbum,
        metadata: row.metadata,
        category: {
          id: row.categoryId,
          code: row.categoryCode,
          name: row.categoryName,
          icon: row.categoryIcon,
        },
        rarity: {
          id: row.rarityId,
          code: row.rarityCode,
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
