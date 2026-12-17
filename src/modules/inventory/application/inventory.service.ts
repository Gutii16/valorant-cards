import { z } from "zod";
import {
  inventoryQuerySchema,
  queryInventoryEntries,
  type InventoryCardEntry,
  type InventoryMovementDto,
  type InventorySummary,
} from "@/modules/inventory/domain/types";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";

const historySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25),
});

export async function getUserInventoryService(
  userId: string,
  rawQuery: Record<string, unknown>,
): Promise<{
  summary: InventorySummary;
  items: InventoryCardEntry[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const query = inventoryQuerySchema.parse(rawQuery);
  const allOwned = await inventoryRepository.listOwnedCardsForUser(userId);
  return queryInventoryEntries(allOwned, query);
}

export async function getUserInventoryHistoryService(
  userId: string,
  rawParams: Record<string, unknown>,
): Promise<{
  items: InventoryMovementDto[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const { page, pageSize } = historySchema.parse(rawParams);
  const { items, total } = await inventoryRepository.listInventoryMovements(
    userId,
    page,
    pageSize,
  );
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}
