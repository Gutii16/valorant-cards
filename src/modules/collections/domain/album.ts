import type { AlbumProgressSummary, AlbumQuery, CollectionSlotItem } from "./types";

export function computeAlbumProgress(entries: readonly CollectionSlotItem[]): AlbumProgressSummary {
  let discoveredCount = 0;
  let totalCopies = 0;
  let duplicatesCount = 0;

  for (const entry of entries) {
    if (entry.discovered && entry.quantity > 0) {
      discoveredCount += 1;
      totalCopies += entry.quantity;
      duplicatesCount += Math.max(0, entry.quantity - 1);
    }
  }

  const totalSlots = entries.length;
  const missingCount = Math.max(0, totalSlots - discoveredCount);
  const completionPct =
    totalSlots === 0 ? 0 : Number(((discoveredCount / totalSlots) * 100).toFixed(1));

  return {
    totalSlots,
    discoveredCount,
    missingCount,
    totalCopies,
    duplicatesCount,
    completionPct,
  };
}

/**
 * Pure filtering, sorting and pagination over album slots.
 * Keeps album binder logic 100% deterministic and unit-testable.
 */
export function queryAlbumEntries(
  allEntries: readonly CollectionSlotItem[],
  query: AlbumQuery,
): {
  summary: AlbumProgressSummary;
  filteredSummary: AlbumProgressSummary;
  items: CollectionSlotItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
} {
  const scopedByCollection =
    query.collection === "all"
      ? allEntries
      : allEntries.filter(
          (entry) =>
            entry.collectionSlug === query.collection || entry.collectionId === query.collection,
        );

  const summary = computeAlbumProgress(scopedByCollection);

  const normalizedSearch = query.q ? query.q.trim().toLowerCase() : "";

  const filtered = scopedByCollection.filter((entry) => {
    if (query.category && entry.card.category.code !== query.category) {
      return false;
    }
    if (query.rarity && entry.card.rarity.code !== query.rarity) {
      return false;
    }
    if (query.status === "owned" && !entry.discovered) {
      return false;
    }
    if (query.status === "missing" && entry.discovered) {
      return false;
    }
    if (query.status === "duplicates" && entry.duplicates <= 0) {
      return false;
    }
    if (normalizedSearch.length > 0) {
      const haystack = `${entry.card.name} ${entry.card.code} ${entry.card.category.name} ${entry.card.subcategory ?? ""}`.toLowerCase();
      if (!haystack.includes(normalizedSearch)) {
        return false;
      }
    }
    return true;
  });

  const filteredSummary = computeAlbumProgress(filtered);

  const direction = query.order === "desc" ? -1 : 1;

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;

    switch (query.sort) {
      case "slot":
        cmp = a.collectionSlug.localeCompare(b.collectionSlug) || a.slotNumber - b.slotNumber;
        break;
      case "name":
        cmp = a.card.name.localeCompare(b.card.name, "es");
        break;
      case "rarity":
        cmp = a.card.rarity.rankOrder - b.card.rarity.rankOrder || a.slotNumber - b.slotNumber;
        break;
      case "category":
        cmp =
          a.card.category.name.localeCompare(b.card.category.name, "es") ||
          a.slotNumber - b.slotNumber;
        break;
      case "acquired_at": {
        const aTime = a.firstAcquiredAt ? Date.parse(a.firstAcquiredAt) : null;
        const bTime = b.firstAcquiredAt ? Date.parse(b.firstAcquiredAt) : null;
        if (aTime === null && bTime === null) {
          cmp = a.slotNumber - b.slotNumber;
        } else if (aTime === null) {
          return 1; // Undiscovered always sorted to the end regardless of asc/desc
        } else if (bTime === null) {
          return -1;
        } else {
          cmp = aTime - bTime;
        }
        break;
      }
    }

    return cmp * direction;
  });

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const safePage = Math.min(query.page, totalPages);
  const start = (safePage - 1) * query.pageSize;
  const items = sorted.slice(start, start + query.pageSize);

  return {
    summary,
    filteredSummary,
    items,
    pagination: {
      page: safePage,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
  };
}
