import { z } from "zod";
import { CARD_CATEGORIES, RARITY_CODES, type CardCategoryCode, type RarityCode } from "./rarities";

export interface CardCategoryDto {
  id: string;
  code: CardCategoryCode;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
}

export interface RarityDto {
  id: string;
  code: RarityCode;
  name: string;
  rankOrder: number;
  defaultWeightBps: number;
  probabilityPct: number;
  colorHex: string;
  effectStyle: string;
  xpNewCard: number;
  xpDuplicate: number;
}

export interface CardCatalogItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: {
    id: string;
    code: CardCategoryCode;
    name: string;
    icon: string;
  };
  subcategory: string | null;
  rarity: {
    id: string;
    code: RarityCode;
    name: string;
    rankOrder: number;
    colorHex: string;
    effectStyle: string;
  };
  frontImageUrl: string;
  backImageUrl: string | null;
  season: string;
  publishedAt: string;
  countsForMainAlbum: boolean;
  metadata: Record<string, unknown>;
}

export interface CardDetailDto extends CardCatalogItem {
  collections: Array<{
    id: string;
    slug: string;
    name: string;
    season: string;
    slotNumber: number;
  }>;
}

export const cardCatalogQuerySchema = z.object({
  category: z.enum(CARD_CATEGORIES).optional(),
  rarity: z.enum(RARITY_CODES).optional(),
  collection: z.string().trim().min(1).max(120).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["name", "rarity", "category", "published_at"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(24),
});

export type CardCatalogQuery = z.infer<typeof cardCatalogQuerySchema>;
