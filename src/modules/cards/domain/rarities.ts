export const TOTAL_RARITY_BPS = 10_000;

export const CARD_CATEGORIES = [
  "AGENTS",
  "WEAPONS",
  "WEAPON_SKINS",
  "MAPS",
  "PLAYER_CARDS",
  "SPRAYS",
  "GUN_BUDDIES",
  "RANKS",
  "SPECIAL",
  "TITLES",
  "FLEX",
] as const;

export type CardCategoryCode = (typeof CARD_CATEGORIES)[number];

export const RARITY_CODES = ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"] as const;
export type RarityCode = (typeof RARITY_CODES)[number];

export interface RarityWeightEntry {
  rarityId: string;
  code: RarityCode;
  rankOrder: number;
  weightBps: number;
}

export function validateRarityWeightsSum(entries: readonly RarityWeightEntry[]): {
  valid: boolean;
  totalBps: number;
} {
  if (entries.length === 0) {
    return { valid: false, totalBps: 0 };
  }

  let totalBps = 0;
  for (const entry of entries) {
    if (!Number.isInteger(entry.weightBps) || entry.weightBps < 0 || entry.weightBps > TOTAL_RARITY_BPS) {
      return { valid: false, totalBps: -1 };
    }
    totalBps += entry.weightBps;
  }

  return { valid: totalBps === TOTAL_RARITY_BPS, totalBps };
}

/**
 * Pure deterministic mapping from a server-generated cryptographically secure roll
 * `rolledBps` in [0, 9999] to a rarity entry.
 */
export function selectRarityByRoll(
  entries: readonly RarityWeightEntry[],
  rolledBps: number,
): RarityWeightEntry {
  const { valid, totalBps } = validateRarityWeightsSum(entries);
  if (!valid) {
    throw new Error(`Invalid rarity distribution: totalBps=${totalBps}, expected ${TOTAL_RARITY_BPS}`);
  }
  if (!Number.isInteger(rolledBps) || rolledBps < 0 || rolledBps >= TOTAL_RARITY_BPS) {
    throw new RangeError(`rolledBps must be an integer in [0, ${TOTAL_RARITY_BPS - 1}]`);
  }

  let cumulative = 0;
  for (const entry of entries) {
    cumulative += entry.weightBps;
    if (rolledBps < cumulative) {
      return entry;
    }
  }

  const last = entries[entries.length - 1];
  if (!last) {
    throw new Error("Rarity entries cannot be empty");
  }
  return last;
}
