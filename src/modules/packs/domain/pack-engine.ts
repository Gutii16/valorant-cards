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
      "Este pack no se encuentra disponible en este momento.",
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
      "No hay rarezas con peso positivo disponibles para este pack.",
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

export const PITY_SOFT_START = 10;
export const PITY_HARD_CAP = 15;
export const PITY_SOFT_STEP_BPS = 500; // +5% Legendary chance per pack from 10 to 14
export const PITY_HARD_CAP_LEGENDARY_BPS = 7000; // 70% Legendary chance on the 15th pack without Legendary
export const PITY_HARD_CAP_LEGENDARY_PCT = 70;
export const GOD_PACK_CHANCE_BPS = 5; // 0.05% (1 in 2,000 packs) chance for all 5 cards to be LEGENDARY

/**
 * Natural duplicate bias (in basis points out of 10,000) so duplicates appear
 * realistically even in a 4,897-card catalog, extending album longevity and making
 * duplicate recycling & P2P trades meaningful from early on.
 */
export const DUPLICATE_BIAS_BPS_BY_RARITY: Record<RarityCode, number> = {
  COMMON: 6200, // 62%
  UNCOMMON: 5500, // 55%
  RARE: 4500, // 45%
  EPIC: 2000, // 20%
  LEGENDARY: 1500, // 15%
};

function pickCandidateWithDuplicateBias(
  pool: readonly PoolCardCandidate[],
  ownedCardIds: ReadonlySet<string> | undefined,
  rarityCode: RarityCode,
  randomInt: (min: number, maxExclusive: number) => number,
): PoolCardCandidate {
  if (ownedCardIds && ownedCardIds.size > 0) {
    const ownedInPool = pool.filter((c) => ownedCardIds.has(c.cardId));
    if (ownedInPool.length > 0 && ownedInPool.length < pool.length) {
      const biasBps = DUPLICATE_BIAS_BPS_BY_RARITY[rarityCode] ?? 3000;
      if (randomInt(0, TOTAL_RARITY_BPS) < biasBps) {
        return pickWeightedCandidate(ownedInPool, randomInt);
      }
    }
  }
  return pickWeightedCandidate(pool, randomInt);
}

export interface PityStatusDto {
  counter: number;
  softStart: number;
  hardCap: number;
  bonusLegendaryPct: number;
  hardCapLegendaryPct: number;
  nextPackGuaranteedLegendary: boolean;
}

export function computePityStatus(counter: number): PityStatusDto {
  const safe = Math.max(0, Math.floor(counter));
  const softSteps = safe >= PITY_SOFT_START ? Math.min(safe - PITY_SOFT_START + 1, PITY_HARD_CAP - PITY_SOFT_START) : 0;
  return {
    counter: safe,
    softStart: PITY_SOFT_START,
    hardCap: PITY_HARD_CAP,
    bonusLegendaryPct: Number(((softSteps * PITY_SOFT_STEP_BPS) / 100).toFixed(1)),
    hardCapLegendaryPct: PITY_HARD_CAP_LEGENDARY_PCT,
    nextPackGuaranteedLegendary: safe >= PITY_HARD_CAP - 1,
  };
}

/**
 * Computes the next pity counter after opening a pack.
 * Resets to 0 when a Legendary is pulled OR after the 15th pack of the cycle completes,
 * so pack 16 always begins a fresh 1 -> 15 cycle.
 */
export function computeNextPityCounter(currentCounter: number, pulledLegendary: boolean): number {
  if (pulledLegendary) return 0;
  const next = Math.max(0, Math.floor(currentCounter)) + 1;
  return next >= PITY_HARD_CAP ? 0 : next;
}

/**
 * Applies soft-pity Legendary boost (from counter >= 10) while keeping weights summing to 10,000 bps.
 */
export function applyLegendaryPityToWeights(
  entries: readonly RarityWeightEntry[],
  pityCounter: number,
): {
  adjustedWeights: RarityWeightEntry[];
  bonusLegendaryBps: number;
  isHardPityGuaranteed: boolean;
} {
  const safeCounter = Math.max(0, Math.floor(pityCounter));
  const isHardPityGuaranteed = safeCounter >= PITY_HARD_CAP - 1;
  const legendary = entries.find((e) => e.code === "LEGENDARY");

  if (!legendary || safeCounter < PITY_SOFT_START) {
    return {
      adjustedWeights: entries.map((e) => ({ ...e })),
      bonusLegendaryBps: 0,
      isHardPityGuaranteed,
    };
  }

  const softSteps = Math.min(safeCounter - PITY_SOFT_START + 1, PITY_HARD_CAP - PITY_SOFT_START);
  const desiredBonus = softSteps * PITY_SOFT_STEP_BPS;
  const nonLegendaryPool = entries
    .filter((e) => e.code !== "LEGENDARY" && e.weightBps > 0)
    .sort((a, b) => a.rankOrder - b.rankOrder); // deduct from COMMON -> UNCOMMON first

  const maxAvailableToShift = nonLegendaryPool.reduce((acc, e) => acc + e.weightBps, 0);
  const actualBonus = Math.min(desiredBonus, Math.max(0, maxAvailableToShift - 500));

  if (actualBonus <= 0) {
    return {
      adjustedWeights: entries.map((e) => ({ ...e })),
      bonusLegendaryBps: 0,
      isHardPityGuaranteed,
    };
  }

  let remainingToDeduct = actualBonus;
  const deductions = new Map<string, number>();
  for (const item of nonLegendaryPool) {
    if (remainingToDeduct <= 0) break;
    const take = Math.min(item.weightBps, remainingToDeduct);
    deductions.set(item.rarityId, take);
    remainingToDeduct -= take;
  }

  const adjustedWeights = entries.map((e) => {
    if (e.rarityId === legendary.rarityId) {
      return { ...e, weightBps: e.weightBps + actualBonus };
    }
    const ded = deductions.get(e.rarityId) ?? 0;
    return { ...e, weightBps: e.weightBps - ded };
  });

  return {
    adjustedWeights,
    bonusLegendaryBps: actualBonus,
    isHardPityGuaranteed,
  };
}

/**
 * Server-side cryptographically secure pack roller with Legendary Pity protection.
 * Places guaranteed high-rarity slots at the end of the reveal sequence.
 */
export function rollPackSlots(params: {
  cardsCount: number;
  guaranteedSlots: number;
  guaranteedMinRankOrder: number | null;
  effectiveWeights: readonly RarityWeightEntry[];
  poolCandidates: readonly PoolCardCandidate[];
  ownedCardIds?: ReadonlySet<string>;
  pityCounter?: number;
  godPackChanceBps?: number;
  godPackRandomInt?: (min: number, maxExclusive: number) => number;
  randomInt?: (min: number, maxExclusive: number) => number;
}): {
  slots: RolledPackSlot[];
  weightsSnapshot: Array<{ code: RarityCode; weightBps: number }>;
  wasHardPityTriggered: boolean;
  wasGodPack: boolean;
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
      "Este pack no tiene cartas activas configuradas en su pool.",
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

  const renormalized = renormalizeWeightsTo10000(eligibleBaseWeights);
  const pityResult = applyLegendaryPityToWeights(renormalized, params.pityCounter ?? 0);
  const normalizedBaseWeights = pityResult.adjustedWeights;
  const legendaryEntry = normalizedBaseWeights.find(
    (e) => e.code === "LEGENDARY" && (candidatesByRarityId.get(e.rarityId)?.length ?? 0) > 0,
  );

  let normalizedGuaranteedWeights: RarityWeightEntry[] | null = null;
  if (params.guaranteedSlots > 0 && params.guaranteedMinRankOrder !== null) {
    const eligibleGuaranteed = normalizedBaseWeights.filter(
      (entry) => entry.rankOrder >= params.guaranteedMinRankOrder!,
    );
    if (eligibleGuaranteed.length === 0) {
      throw new AppError(
        "El pack requiere rareza mínima garantizada pero no hay cartas elegibles en el pool.",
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
  let alreadyRolledLegendary = false;
  let wasHardPityTriggered = false;

  // Ultra-rare God Pack check (default 0.05% = 1 in 2,000 packs): all 5 cards roll LEGENDARY!
  const godPackChanceBps = Math.max(0, params.godPackChanceBps ?? GOD_PACK_CHANCE_BPS);
  const godPackRand = params.godPackRandomInt ?? secureRandomInt;
  const isGodPack =
    Boolean(legendaryEntry) &&
    params.cardsCount >= 4 &&
    godPackChanceBps > 0 &&
    godPackRand(0, TOTAL_RARITY_BPS) < godPackChanceBps;

  if (isGodPack && legendaryEntry) {
    const legendaryPool = candidatesByRarityId.get(legendaryEntry.rarityId) ?? [];
    for (let slotIndex = 0; slotIndex < params.cardsCount; slotIndex += 1) {
      const candidate = pickWeightedCandidate(legendaryPool, randomInt);
      slots.push({
        slotIndex,
        candidate,
        rolledBps: TOTAL_RARITY_BPS - 1,
        wasGuaranteedSlot: slotIndex >= normalSlotsCount && normalizedGuaranteedWeights !== null,
      });
    }
    return {
      slots,
      weightsSnapshot: normalizedBaseWeights.map((w) => ({
        code: w.code,
        weightBps: w.weightBps,
      })),
      wasHardPityTriggered: false,
      wasGodPack: true,
    };
  }

  for (let slotIndex = 0; slotIndex < params.cardsCount; slotIndex += 1) {
    const isLastSlot = slotIndex === params.cardsCount - 1;

    // Pity cap (pack 15 without Legendary): 70% chance to award Legendary on the final slot.
    // On the remaining 33%, upgrade the slot to Epic (or highest non-legendary available) and keep pity active.
    if (isLastSlot && pityResult.isHardPityGuaranteed && !alreadyRolledLegendary && legendaryEntry) {
      const pityRoll = randomInt(0, TOTAL_RARITY_BPS);
      if (pityRoll < PITY_HARD_CAP_LEGENDARY_BPS) {
        const pool = candidatesByRarityId.get(legendaryEntry.rarityId) ?? [];
        const candidate = pickWeightedCandidate(pool, randomInt);
        wasHardPityTriggered = true;
        alreadyRolledLegendary = true;
        slots.push({
          slotIndex,
          candidate,
          rolledBps: pityRoll,
          wasGuaranteedSlot: true,
        });
        continue;
      }

      const fallbackEntry = normalizedBaseWeights
        .filter((e) => e.code !== "LEGENDARY" && (candidatesByRarityId.get(e.rarityId)?.length ?? 0) > 0)
        .sort((a, b) => b.rankOrder - a.rankOrder)[0];

      if (fallbackEntry) {
        const fallbackPool = candidatesByRarityId.get(fallbackEntry.rarityId) ?? [];
        const candidate = pickWeightedCandidate(fallbackPool, randomInt);
        slots.push({
          slotIndex,
          candidate,
          rolledBps: pityRoll,
          wasGuaranteedSlot: true,
        });
        continue;
      }
    }

    const isGuaranteed = slotIndex >= normalSlotsCount && normalizedGuaranteedWeights !== null;
    const activeWeights = isGuaranteed ? normalizedGuaranteedWeights! : normalizedBaseWeights;
    const rolledBps = randomInt(0, TOTAL_RARITY_BPS);
    const chosenRarity = selectRarityByRoll(activeWeights, rolledBps);
    const pool = candidatesByRarityId.get(chosenRarity.rarityId) ?? [];
    const candidate = pickCandidateWithDuplicateBias(
      pool,
      params.ownedCardIds,
      chosenRarity.code,
      randomInt,
    );

    if (candidate.rarityCode === "LEGENDARY") {
      alreadyRolledLegendary = true;
    }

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
    wasHardPityTriggered,
    wasGodPack: false,
  };
}

export const PACK_BUNDLE_TIERS = [
  { quantity: 5, discountPct: 10 },
  { quantity: 10, discountPct: 20 },
] as const;

export type PackBundleQuantity = (typeof PACK_BUNDLE_TIERS)[number]["quantity"];

export interface PackBundlePricing {
  quantity: PackBundleQuantity;
  discountPct: number;
  originalTotal: number;
  finalTotal: number;
  savings: number;
}

export function computePackBundlePricing(
  unitCostGutocoins: number,
  quantity: PackBundleQuantity,
): PackBundlePricing {
  const tier = PACK_BUNDLE_TIERS.find((t) => t.quantity === quantity);
  if (!tier) {
    throw new AppError("Cantidad de lote no soportada (solo x5 o x10).", "VALIDATION_ERROR", 400);
  }
  if (!Number.isInteger(unitCostGutocoins) || unitCostGutocoins <= 0) {
    throw new AppError(
      "Este pack no admite compra por lote con GutoCredits.",
      "VALIDATION_ERROR",
      400,
    );
  }
  const originalTotal = unitCostGutocoins * tier.quantity;
  const finalTotal = Math.round((originalTotal * (100 - tier.discountPct)) / 100);
  return {
    quantity: tier.quantity,
    discountPct: tier.discountPct,
    originalTotal,
    finalTotal,
    savings: originalTotal - finalTotal,
  };
}
