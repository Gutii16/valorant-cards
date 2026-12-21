import { z } from "zod";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import type { PackCatalogDto, PityStatusDto } from "@/modules/packs/domain/pack-engine";
import {
  packsRepository,
  type FreePackCooldownDto,
  type PackOpeningHistoryItem,
  type PackOpeningResultDto,
  type PackVoucherDto,
  type WatchTimeGateDto,
} from "@/modules/packs/infrastructure/packs.repository";

const historyPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(15),
});

const redeemVoucherSchema = z.object({
  packCode: z.string().trim().min(2).max(40),
});

export async function listAvailablePacksService(): Promise<PackCatalogDto[]> {
  return packsRepository.listPacksCatalog();
}

export async function getUserFreePackAndVouchersService(userId: string): Promise<{
  freePack: FreePackCooldownDto;
  vouchers: PackVoucherDto[];
  pity: PityStatusDto;
  watchTime: WatchTimeGateDto;
}> {
  const [freePack, vouchers, pity, watchTime] = await Promise.all([
    packsRepository.getFreePackCooldownStatus(userId),
    packsRepository.listPendingVouchers(userId),
    packsRepository.getPityStatus(userId),
    packsRepository.getUserWatchTimeGate(userId),
  ]);
  return { freePack, vouchers, pity, watchTime };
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
    mode: "PURCHASE",
  });
}

export async function claimFreeCooldownPackService(params: {
  userId: string;
  rawIdempotencyKey: string | null;
}): Promise<PackOpeningResultDto> {
  const idempotencyKey = idempotencyKeySchema.parse(params.rawIdempotencyKey);
  return packsRepository.openPackAtomically({
    userId: params.userId,
    packIdOrCode: "BASIC_PACK",
    idempotencyKey: `free:${idempotencyKey}`,
    mode: "FREE_COOLDOWN",
  });
}

export async function redeemPackVoucherService(params: {
  userId: string;
  voucherId: string;
  rawBody: unknown;
  rawIdempotencyKey: string | null;
}): Promise<PackOpeningResultDto> {
  const idempotencyKey = idempotencyKeySchema.parse(params.rawIdempotencyKey);
  const { packCode } = redeemVoucherSchema.parse(params.rawBody);
  return packsRepository.openPackAtomically({
    userId: params.userId,
    packIdOrCode: packCode,
    idempotencyKey: `voucher:${params.voucherId}:${idempotencyKey}`,
    mode: "VOUCHER",
    voucherId: params.voucherId,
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
