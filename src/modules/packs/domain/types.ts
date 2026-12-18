export const PACK_TYPES = [
  "BASIC_PACK",
  "PREMIUM_PACK",
  "SPECIAL_PACK",
  "LEGENDARY_PACK",
  "RADIANT_PACK",
  "EVENT_PACK",
] as const;

export type PackType = (typeof PACK_TYPES)[number];

export const WALLET_TX_TYPES = [
  "WELCOME_BONUS",
  "DAILY_BONUS",
  "PACK_PURCHASE",
  "PACK_SELL",
  "DUPLICATE_RECYCLE",
  "ACHIEVEMENT_REWARD",
  "EVENT_REWARD",
  "TWITCH_REWARD",
  "ADMIN_CREDIT",
  "ADMIN_DEBIT",
] as const;

export type WalletTxType = (typeof WALLET_TX_TYPES)[number];

const DEFAULT_SELL_BY_CODE: Record<string, number> = {
  BASIC_PACK: 60,
  PREMIUM_PACK: 130,
  SPECIAL_PACK: 225,
  EVENT_PACK: 300,
  LEGENDARY_PACK: 450,
  RADIANT_PACK: 900,
};

/**
 * Computes the Gutocoins resale value of an unopened pack voucher (60% of normal cost,
 * always strictly below both single and discounted bundle purchase costs).
 */
export function computePackVoucherSellValue(
  allowedPackCodes: readonly string[],
  packCostByCode?: ReadonlyMap<string, number>,
): number {
  if (allowedPackCodes.length === 0) return 60;
  if (allowedPackCodes.length > 1) {
    // Choice vouchers (e.g. Sub reward or Admin "ANY") sell for a fair flat value
    return 150;
  }
  const code = allowedPackCodes[0]!;
  const liveCost = packCostByCode?.get(code);
  if (typeof liveCost === "number" && liveCost > 0) {
    return Math.max(25, Math.floor((liveCost * 0.6) / 5) * 5);
  }
  return DEFAULT_SELL_BY_CODE[code] ?? 60;
}
