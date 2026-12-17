import { describe, expect, it } from "vitest";
import { cardCatalogQuerySchema } from "@/modules/cards/domain/types";
import { computeAlbumProgress, queryAlbumEntries } from "@/modules/collections/domain/album";
import { albumQuerySchema, type CollectionSlotItem } from "@/modules/collections/domain/types";

function makeSlot(
  overrides: Partial<CollectionSlotItem> & {
    slotNumber: number;
    name: string;
    categoryCode?: CollectionSlotItem["card"]["category"]["code"];
    categoryName?: string;
    rarityCode?: CollectionSlotItem["card"]["rarity"]["code"];
    rankOrder?: number;
  },
): CollectionSlotItem {
  const quantity = overrides.quantity ?? 0;
  return {
    slotNumber: overrides.slotNumber,
    collectionId: overrides.collectionId ?? "col-s01",
    collectionSlug: overrides.collectionSlug ?? "protocolo-genesis-s01",
    collectionName: overrides.collectionName ?? "Protocolo Génesis S01",
    discovered: overrides.discovered ?? quantity > 0,
    quantity,
    duplicates: overrides.duplicates ?? Math.max(0, quantity - 1),
    firstAcquiredAt: overrides.firstAcquiredAt ?? null,
    card: {
      id: `card-${overrides.slotNumber}`,
      code: `GC-S01-${String(overrides.slotNumber).padStart(3, "0")}`,
      name: overrides.name,
      description: `Descripción de ${overrides.name}`,
      subcategory: null,
      frontImageUrl: "/placeholders/card-emblem.svg",
      backImageUrl: "/placeholders/card-back.svg",
      season: "S01",
      publishedAt: "2026-01-01T00:00:00.000Z",
      countsForMainAlbum: true,
      metadata: {},
      category: {
        id: `cat-${overrides.categoryCode ?? "AGENTS"}`,
        code: overrides.categoryCode ?? "AGENTS",
        name: overrides.categoryName ?? "Agentes",
        icon: "user-check",
      },
      rarity: {
        id: `rar-${overrides.rarityCode ?? "COMMON"}`,
        code: overrides.rarityCode ?? "COMMON",
        name: overrides.rarityCode ?? "Común",
        rankOrder: overrides.rankOrder ?? 1,
        colorHex: "#94A3B8",
        effectStyle: "matte",
      },
    },
  };
}

const SAMPLE_SLOTS: CollectionSlotItem[] = [
  makeSlot({
    slotNumber: 1,
    name: "Vanguard Alpha",
    categoryCode: "AGENTS",
    categoryName: "Agentes",
    rarityCode: "LEGENDARY",
    rankOrder: 5,
    quantity: 2,
    firstAcquiredAt: "2026-03-10T10:00:00.000Z",
  }),
  makeSlot({
    slotNumber: 2,
    name: "Carabina Spectre-X",
    categoryCode: "WEAPONS",
    categoryName: "Armas",
    rarityCode: "COMMON",
    rankOrder: 1,
    quantity: 3,
    firstAcquiredAt: "2026-03-01T10:00:00.000Z",
  }),
  makeSlot({
    slotNumber: 3,
    name: "Sector Obsidiana",
    categoryCode: "MAPS",
    categoryName: "Mapas",
    rarityCode: "RARE",
    rankOrder: 3,
    quantity: 0,
    firstAcquiredAt: null,
  }),
  makeSlot({
    slotNumber: 4,
    name: "Acabado Carmesí",
    categoryCode: "WEAPON_SKINS",
    categoryName: "Skins de Armas",
    rarityCode: "EPIC",
    rankOrder: 4,
    quantity: 1,
    firstAcquiredAt: "2026-03-05T10:00:00.000Z",
  }),
  makeSlot({
    slotNumber: 1,
    collectionId: "col-fnd",
    collectionSlug: "fundadores-gutacrew",
    collectionName: "Edición Fundadores",
    name: "Fundador Carmesí",
    categoryCode: "SPECIAL",
    categoryName: "Especiales",
    rarityCode: "LEGENDARY",
    rankOrder: 5,
    quantity: 0,
    firstAcquiredAt: null,
  }),
];

describe("Catalog and Album query validation", () => {
  it("parses valid queries and rejects unsupported categories or rarities", () => {
    const parsed = cardCatalogQuerySchema.parse({
      category: "AGENTS",
      rarity: "LEGENDARY",
      page: "2",
      pageSize: "12",
    });
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(12);

    expect(() => cardCatalogQuerySchema.parse({ category: "INVALID_CAT" })).toThrow();
    expect(() => albumQuerySchema.parse({ status: "hacked" })).toThrow();
    expect(() => albumQuerySchema.parse({ pageSize: 100 })).toThrow();
  });
});

describe("Album progress & binder engine", () => {
  it("computes accurate discovered, missing, duplicates and completion percentage", () => {
    const progress = computeAlbumProgress(SAMPLE_SLOTS);
    expect(progress).toEqual({
      totalSlots: 5,
      discoveredCount: 3,
      missingCount: 2,
      totalCopies: 6,
      duplicatesCount: 3, // (2-1) + (3-1) + (1-1) = 3
      completionPct: 60,
    });

    expect(computeAlbumProgress([])).toEqual({
      totalSlots: 0,
      discoveredCount: 0,
      missingCount: 0,
      totalCopies: 0,
      duplicatesCount: 0,
      completionPct: 0,
    });
  });

  it("filters by collection, ownership status, category, rarity, and search query", () => {
    const baseQuery = albumQuerySchema.parse({});

    // Collection scope
    const fndOnly = queryAlbumEntries(SAMPLE_SLOTS, {
      ...baseQuery,
      collection: "fundadores-gutacrew",
    });
    expect(fndOnly.items).toHaveLength(1);
    expect(fndOnly.items[0]?.card.name).toBe("Fundador Carmesí");

    // Owned only
    const owned = queryAlbumEntries(SAMPLE_SLOTS, { ...baseQuery, status: "owned" });
    expect(owned.items.every((i) => i.discovered)).toBe(true);
    expect(owned.items).toHaveLength(3);

    // Missing only
    const missing = queryAlbumEntries(SAMPLE_SLOTS, { ...baseQuery, status: "missing" });
    expect(missing.items.every((i) => !i.discovered)).toBe(true);
    expect(missing.items).toHaveLength(2);

    // Duplicates only
    const dupes = queryAlbumEntries(SAMPLE_SLOTS, { ...baseQuery, status: "duplicates" });
    expect(dupes.items.map((i) => i.card.name)).toEqual([
      "Vanguard Alpha",
      "Carabina Spectre-X",
    ]);

    // Search + rarity
    const search = queryAlbumEntries(SAMPLE_SLOTS, {
      ...baseQuery,
      rarity: "LEGENDARY",
      q: "vanguard",
    });
    expect(search.items).toHaveLength(1);
    expect(search.items[0]?.card.code).toBe("GC-S01-001");
  });

  it("sorts by rarity, name, category, and acquired_at keeping undiscovered cards last", () => {
    const baseQuery = albumQuerySchema.parse({ collection: "protocolo-genesis-s01" });

    const byRarityDesc = queryAlbumEntries(SAMPLE_SLOTS, {
      ...baseQuery,
      sort: "rarity",
      order: "desc",
    });
    expect(byRarityDesc.items.map((i) => i.card.rarity.code)).toEqual([
      "LEGENDARY",
      "EPIC",
      "RARE",
      "COMMON",
    ]);

    const byAcquiredDesc = queryAlbumEntries(SAMPLE_SLOTS, {
      ...baseQuery,
      sort: "acquired_at",
      order: "desc",
    });
    expect(byAcquiredDesc.items.map((i) => i.card.name)).toEqual([
      "Vanguard Alpha", // Mar 10
      "Acabado Carmesí", // Mar 05
      "Carabina Spectre-X", // Mar 01
      "Sector Obsidiana", // undiscovered stays last
    ]);

    const byAcquiredAsc = queryAlbumEntries(SAMPLE_SLOTS, {
      ...baseQuery,
      sort: "acquired_at",
      order: "asc",
    });
    expect(byAcquiredAsc.items[3]?.card.name).toBe("Sector Obsidiana");
  });

  it("paginates deterministically and clamps out-of-range page numbers", () => {
    const query = albumQuerySchema.parse({ page: 2, pageSize: 2, sort: "name", order: "asc" });
    const page2 = queryAlbumEntries(SAMPLE_SLOTS, query);
    expect(page2.items).toHaveLength(2);
    expect(page2.pagination).toEqual({
      page: 2,
      pageSize: 2,
      total: 5,
      totalPages: 3,
    });

    const clamped = queryAlbumEntries(SAMPLE_SLOTS, { ...query, page: 99 });
    expect(clamped.pagination.page).toBe(3);
    expect(clamped.items).toHaveLength(1);
  });
});
