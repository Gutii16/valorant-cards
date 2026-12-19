import { z } from "zod";
import { CARD_CATEGORIES, RARITY_CODES } from "@/modules/cards/domain/rarities";
import type { CardCatalogItem } from "@/modules/cards/domain/types";

export const INVENTORY_MOVEMENT_TYPES = [
  "PACK_OPEN",
  "DUPLICATE_RECYCLE",
  "TRADE_IN",
  "TRADE_OUT",
  "EVENT_REWARD",
  "ADMIN_GRANT",
  "ADMIN_REVOKE",
] as const;

export const RECYCLE_VALUE_BY_RARITY: Record<
  CardCatalogItem["rarity"]["code"],
  number
> = {
  COMMON: 10,
  UNCOMMON: 25,
  RARE: 50,
  EPIC: 120,
  LEGENDARY: 300,
};

export const recycleDuplicatesSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("single"),
    cardId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(999).default(1),
  }),
  z.object({
    mode: z.literal("sell_card"),
    cardId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(999).default(1),
  }),
  z.object({
    mode: z.literal("all_duplicates"),
    includeEpicAndLegendary: z.boolean().default(false),
  }),
]);

export type RecycleDuplicatesInput = z.infer<typeof recycleDuplicatesSchema>;

export function getRecyclableDuplicatesCount(entry: {
  quantity: number;
  lockedQuantity: number;
}): number {
  return Math.max(0, entry.quantity - entry.lockedQuantity - 1);
}

export function getSellableCopiesCount(entry: {
  quantity: number;
  lockedQuantity: number;
}): number {
  return Math.max(0, entry.quantity - entry.lockedQuantity);
}

export type InventoryMovementType = (typeof INVENTORY_MOVEMENT_TYPES)[number];

export interface InventoryCardEntry {
  card: CardCatalogItem;
  quantity: number;
  lockedQuantity: number;
  availableQuantity: number;
  duplicates: number;
  firstAcquiredAt: string;
  lastAcquiredAt: string;
}

export interface InventorySummary {
  uniqueCardsCount: number;
  totalCopiesCount: number;
  duplicatesCount: number;
  lockedCopiesCount: number;
}

export interface InventoryMovementDto {
  id: string;
  delta: number;
  balanceAfter: number;
  movementType: InventoryMovementType;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
  card: {
    id: string;
    code: string;
    name: string;
    rarityCode: CardCatalogItem["rarity"]["code"];
    rarityName: string;
    categoryName: string;
  };
}

export const inventoryQuerySchema = z.object({
  category: z.enum(CARD_CATEGORIES).optional(),
  rarity: z.enum(RARITY_CODES).optional(),
  duplicatesOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["acquired_at", "quantity", "rarity", "name", "category"]).default("acquired_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

export function computeInventorySummary(entries: readonly InventoryCardEntry[]): InventorySummary {
  let uniqueCardsCount = 0;
  let totalCopiesCount = 0;
  let duplicatesCount = 0;
  let lockedCopiesCount = 0;

  for (const entry of entries) {
    if (entry.quantity > 0) {
      uniqueCardsCount += 1;
      totalCopiesCount += entry.quantity;
      duplicatesCount += Math.max(0, entry.quantity - 1);
      lockedCopiesCount += entry.lockedQuantity;
    }
  }

  return {
    uniqueCardsCount,
    totalCopiesCount,
    duplicatesCount,
    lockedCopiesCount,
  };
}

export function queryInventoryEntries(
  allEntries: readonly InventoryCardEntry[],
  query: InventoryQuery,
): {
  summary: InventorySummary;
  items: InventoryCardEntry[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
} {
  const summary = computeInventorySummary(allEntries);
  const search = query.q ? query.q.trim().toLowerCase() : "";

  const filtered = allEntries.filter((entry) => {
    if (entry.quantity <= 0) return false;
    if (query.category && entry.card.category.code !== query.category) return false;
    if (query.rarity && entry.card.rarity.code !== query.rarity) return false;
    if (query.duplicatesOnly && entry.duplicates <= 0) return false;
    if (search) {
      const hay = `${entry.card.name} ${entry.card.code} ${entry.card.category.name}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const dir = query.order === "desc" ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (query.sort) {
      case "acquired_at":
        cmp = Date.parse(a.lastAcquiredAt) - Date.parse(b.lastAcquiredAt);
        break;
      case "quantity":
        cmp = a.quantity - b.quantity || a.card.name.localeCompare(b.card.name, "es");
        break;
      case "rarity":
        cmp =
          a.card.rarity.rankOrder - b.card.rarity.rankOrder ||
          a.card.name.localeCompare(b.card.name, "es");
        break;
      case "category":
        cmp =
          a.card.category.name.localeCompare(b.card.category.name, "es") ||
          a.card.name.localeCompare(b.card.name, "es");
        break;
      case "name":
        cmp = a.card.name.localeCompare(b.card.name, "es");
        break;
    }
    return cmp * dir;
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const safePage = Math.min(query.page, totalPages);
  const start = (safePage - 1) * query.pageSize;

  return {
    summary,
    items: sorted.slice(start, start + query.pageSize),
    pagination: {
      page: safePage,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
  };
}
