import { AppError } from "@/lib/http/errors";
import { secureRandomInt } from "@/lib/security/crypto";
import {
  selectRarityByRoll,
  TOTAL_RARITY_BPS,
  validateRarityWeightsSum,
  type CardCategoryCode,
  type RarityCode,
  type RarityWeightEntry,
} from "@/modules/cards/domain/rarities";
import type { PackType } from "./types";

export interface PackRarityProbabilityDto {
  rarityId: string;
  code: RarityCode;
  name: string;
  colorHex: string;
  weightBps: number;
  probabilityPct: number;
}

export interface PackCatalogDto {
  id: string;
  code: string;
  packType: PackType;
  name: string;
  description: string;
  imageUrl: string | null;
  cardsCount: number;
  costGutocoins: number;
  guaranteedSlots: number;
  guaranteedMinRarity: {
    id: string;
    code: RarityCode;
    name: string;
    colorHex: string;
  } | null;
  startsAt: string | null;
  endsAt: string | null;
  isAvailableNow: boolean;
  probabilities: PackRarityProbabilityDto[];
}

export interface PoolCardCandidate {
  cardId: string;
  code: string;
  name: string;
  description: string;
  categoryCode: CardCategoryCode;
  categoryName: string;
  categoryIcon: string;
  subcategory: string | null;
  rarityId: string;
  rarityCode: RarityCode;
  rarityName: string;
  rarityRankOrder: number;
  rarityColorHex: string;
  rarityEffectStyle: string;
  frontImageUrl: string;
  backImageUrl: string | null;
  season: string;
  xpNewCard: number;
  xpDuplicate: number;
  weightMultiplier: number;
}

export interface RolledPackSlot {
  slotIndex: number;
  candidate: PoolCardCandidate;
  rolledBps: number;
  wasGuaranteedSlot: boolean;
}

export interface PackAvailabilityInput {
  isActive: boolean;
  deletedAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
}

export function isPackAvailableAt(pack: PackAvailabilityInput, now = new Date()): boolean {
  if (!pack.isActive || pack.deletedAt !== null) {
    return false;
  }
  if (pack.startsAt && now < pack.startsAt) {
    return false;
  }
  if (pack.endsAt && now >= pack.endsAt) {
    return false;
  }
  return true;
}

export function assertPackAvailable(pack: PackAvailabilityInput, now = new Date()): void {
  if (!isPackAvailableAt(pack, now)) {
    throw new AppError(
      "Este sobre no se encuentra disponible en este momento.",
      "PACK_UNAVAILABLE",
      422,
    );
  }
}

/**
 * Proportionally rescales a subset of positive rarity weights so their integer
 * basis points sum to exactly 10000.
 */
export function renormalizeWeightsTo10000(
  entries: readonly RarityWeightEntry[],
): RarityWeightEntry[] {
  const positive = entries.filter((e) => e.weightBps > 0);
  if (positive.length === 0) {
    throw new AppError(
      "No hay rarezas con peso positivo disponibles para este sobre.",
      "PACK_UNAVAILABLE",
      422,
    );
  }

  const totalRaw = positive.reduce((acc, item) => acc + item.weightBps, 0);
  const scaled = positive.map((item) => ({
    ...item,
    weightBps: Math.floor((item.weightBps * TOTAL_RARITY_BPS) / totalRaw),
  }));

  const currentSum = scaled.reduce((acc, item) => acc + item.weightBps, 0);
  const remainder = TOTAL_RARITY_BPS - currentSum;
  if (remainder > 0 && scaled[0]) {
    scaled[0] = {
      ...scaled[0],
      weightBps: scaled[0].weightBps + remainder,
    };
  }

  return scaled;
}

export function pickWeightedCandidate(
  candidates: readonly PoolCardCandidate[],
  randomInt: (min: number, maxExclusive: number) => number,
): PoolCardCandidate {
  if (candidates.length === 0) {
    throw new AppError("Pool de cartas vacío para la rareza sorteada.", "PACK_UNAVAILABLE", 422);
  }

  const totalWeight = candidates.reduce((acc, item) => acc + Math.max(1, item.weightMultiplier), 0);
  const target = randomInt(0, totalWeight);

  let cursor = 0;
  for (const candidate of candidates) {
    cursor += Math.max(1, candidate.weightMultiplier);
    if (target < cursor) {
      return candidate;
    }
  }

  return candidates[candidates.length - 1]!;
}

/**
 * Server-side cryptographically secure pack roller.
 * Places guaranteed high-rarity slots at the end of the reveal sequence.
 */
export function rollPackSlots(params: {
  cardsCount: number;
  guaranteedSlots: number;
  guaranteedMinRankOrder: number | null;
  effectiveWeights: readonly RarityWeightEntry[];
  poolCandidates: readonly PoolCardCandidate[];
  randomInt?: (min: number, maxExclusive: number) => number;
}): {
  slots: RolledPackSlot[];
  weightsSnapshot: Array<{ code: RarityCode; weightBps: number }>;
} {
  const randomInt = params.randomInt ?? secureRandomInt;

  const { valid, totalBps } = validateRarityWeightsSum(params.effectiveWeights);
  if (!valid) {
    throw new AppError(
      `Distribución de rarezas inválida (${totalBps} bps, esperado ${TOTAL_RARITY_BPS}).`,
      "PACK_UNAVAILABLE",
      500,
    );
  }

  if (params.poolCandidates.length === 0) {
    throw new AppError(
      "Este sobre no tiene cartas activas configuradas en su pool.",
      "PACK_UNAVAILABLE",
      422,
    );
  }

  // Group eligible cards by rarityId
  const candidatesByRarityId = new Map<string, PoolCardCandidate[]>();
  for (const card of params.poolCandidates) {
    const list = candidatesByRarityId.get(card.rarityId) ?? [];
    list.push(card);
    candidatesByRarityId.set(card.rarityId, list);
  }

  const eligibleBaseWeights = params.effectiveWeights.filter(
    (entry) => (candidatesByRarityId.get(entry.rarityId)?.length ?? 0) > 0 && entry.weightBps > 0,
  );

  if (eligibleBaseWeights.length === 0) {
    throw new AppError(
      "Ninguna carta del pool coincide con rarezas con probabilidad activa.",
      "PACK_UNAVAILABLE",
      422,
    );
  }

  const normalizedBaseWeights = renormalizeWeightsTo10000(eligibleBaseWeights);

  let normalizedGuaranteedWeights: RarityWeightEntry[] | null = null;
  if (params.guaranteedSlots > 0 && params.guaranteedMinRankOrder !== null) {
    const eligibleGuaranteed = eligibleBaseWeights.filter(
      (entry) => entry.rankOrder >= params.guaranteedMinRankOrder!,
    );
    if (eligibleGuaranteed.length === 0) {
      throw new AppError(
        "El sobre requiere rareza mínima garantizada pero no hay cartas elegibles en el pool.",
        "PACK_UNAVAILABLE",
        422,
      );
    }
    normalizedGuaranteedWeights = renormalizeWeightsTo10000(eligibleGuaranteed);
  }

  const normalSlotsCount = Math.max(
    0,
    params.cardsCount - (normalizedGuaranteedWeights ? params.guaranteedSlots : 0),
  );

  const slots: RolledPackSlot[] = [];

  for (let slotIndex = 0; slotIndex < params.cardsCount; slotIndex += 1) {
    const isGuaranteed = slotIndex >= normalSlotsCount && normalizedGuaranteedWeights !== null;
    const activeWeights = isGuaranteed ? normalizedGuaranteedWeights! : normalizedBaseWeights;
    const rolledBps = randomInt(0, TOTAL_RARITY_BPS);
    const chosenRarity = selectRarityByRoll(activeWeights, rolledBps);
    const pool = candidatesByRarityId.get(chosenRarity.rarityId) ?? [];
    const candidate = pickWeightedCandidate(pool, randomInt);

    slots.push({
      slotIndex,
      candidate,
      rolledBps,
      wasGuaranteedSlot: isGuaranteed,
    });
  }

  return {
    slots,
    weightsSnapshot: normalizedBaseWeights.map((w) => ({
      code: w.code,
      weightBps: w.weightBps,
    })),
  };
}
