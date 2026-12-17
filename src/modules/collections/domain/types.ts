import { z } from "zod";
import { CARD_CATEGORIES, RARITY_CODES, type RarityCode } from "@/modules/cards/domain/rarities";
import type { CardCatalogItem } from "@/modules/cards/domain/types";

export interface CollectionOverview {
  id: string;
  slug: string;
  name: string;
  description: string;
  season: string;
  coverImageUrl: string | null;
  countsForMainAlbum: boolean;
  totalCards: number;
  discoveredCount: number | null;
  completionPct: number | null;
  rarityCounts: Record<RarityCode, number>;
}

export interface CollectionSlotItem {
  slotNumber: number;
  collectionId: string;
  collectionSlug: string;
  collectionName: string;
  card: CardCatalogItem;
  discovered: boolean;
  quantity: number;
  duplicates: number;
  firstAcquiredAt: string | null;
}

export interface CollectionDetailDto {
  collection: CollectionOverview;
  slots: CollectionSlotItem[];
}

export const albumQuerySchema = z.object({
  collection: z.string().trim().min(1).max(120).default("all"),
  category: z.enum(CARD_CATEGORIES).optional(),
  rarity: z.enum(RARITY_CODES).optional(),
  status: z.enum(["all", "owned", "missing", "duplicates"]).default("all"),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["slot", "name", "rarity", "category", "acquired_at"]).default("slot"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(36).default(12),
});

export type AlbumQuery = z.infer<typeof albumQuerySchema>;

export interface AlbumProgressSummary {
  totalSlots: number;
  discoveredCount: number;
  missingCount: number;
  totalCopies: number;
  duplicatesCount: number;
  completionPct: number;
}

export interface AlbumPageResponse {
  collections: CollectionOverview[];
  summary: AlbumProgressSummary;
  filteredSummary: AlbumProgressSummary;
  items: CollectionSlotItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
