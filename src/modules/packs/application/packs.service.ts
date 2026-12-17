import { z } from "zod";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import type { PackCatalogDto } from "@/modules/packs/domain/pack-engine";
import {
  packsRepository,
  type PackOpeningHistoryItem,
  type PackOpeningResultDto,
} from "@/modules/packs/infrastructure/packs.repository";

const historyPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(15),
});

export async function listAvailablePacksService(): Promise<PackCatalogDto[]> {
  return packsRepository.listPacksCatalog();
}

export async function openPackService(params: {
  userId: string;
  packIdOrCode: string;
  rawIdempotencyKey: string | null;
}): Promise<PackOpeningResultDto> {
  const idempotencyKey = idempotencyKeySchema.parse(params.rawIdempotencyKey);
  return packsRepository.openPackAtomically({
    userId: params.userId,
    packIdOrCode: params.packIdOrCode,
    idempotencyKey,
  });
}

export async function listPackOpeningsService(
  userId: string,
  rawParams: Record<string, unknown>,
): Promise<{
  items: PackOpeningHistoryItem[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const { page, pageSize } = historyPaginationSchema.parse(rawParams);
  const { items, total } = await packsRepository.listUserPackOpenings(userId, page, pageSize);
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
