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

export interface PackSellPricingMeta {
  costGutocoins: number;
  cardsCount?: number;
  guaranteedSlots?: number;
}

const DEFAULT_PACK_SELL_META: Record<string, PackSellPricingMeta> = {
  BASIC_PACK: { costGutocoins: 160, cardsCount: 5, guaranteedSlots: 0 },
  PREMIUM_PACK: { costGutocoins: 260, cardsCount: 5, guaranteedSlots: 0 },
  SPECIAL_PACK: { costGutocoins: 420, cardsCount: 5, guaranteedSlots: 1 },
  EVENT_PACK: { costGutocoins: 580, cardsCount: 5, guaranteedSlots: 1 },
  LEGENDARY_PACK: { costGutocoins: 900, cardsCount: 4, guaranteedSlots: 1 },
  RADIANT_PACK: { costGutocoins: 1600, cardsCount: 3, guaranteedSlots: 0 },
};

function computeSinglePackSellCoins(meta: PackSellPricingMeta): number {
  const cost = Math.max(0, meta.costGutocoins);
  if (cost <= 0) return 60;
  // Base 50% of cost + 5% if pack has 5+ cards + 5% if pack includes a guaranteed rarity slot
  // Always stays within 50%–60% (strictly below discounted bundle costs so it cannot be farmed)
  const cardsBonus = (meta.cardsCount ?? 5) >= 5 ? 0.05 : 0;
  const guaranteeBonus = (meta.guaranteedSlots ?? 0) > 0 ? 0.05 : 0;
  const ratio = 0.5 + cardsBonus + guaranteeBonus;
  return Math.max(25, Math.floor((cost * ratio) / 5) * 5);
}

/**
 * Computes the Gutocoins resale value of an unopened pack voucher proportionally
 * to each eligible pack's price AND contents (card count + guaranteed rarity slot).
 * For multi-choice vouchers, returns the proportional average across eligible packs.
 */
export function computePackVoucherSellValue(
  allowedPackCodes: readonly string[],
  packMetaByCode?: ReadonlyMap<string, PackSellPricingMeta | number>,
): number {
  if (allowedPackCodes.length === 0) return 60;

  const perPackValues = allowedPackCodes.map((code) => {
    const live = packMetaByCode?.get(code);
    const fallback = DEFAULT_PACK_SELL_META[code];
    if (typeof live === "number" && live > 0) {
      return computeSinglePackSellCoins({
        costGutocoins: live,
        cardsCount: fallback?.cardsCount,
        guaranteedSlots: fallback?.guaranteedSlots,
      });
    }
    if (live && typeof live === "object" && live.costGutocoins > 0) {
      return computeSinglePackSellCoins(live);
    }
    if (fallback) {
      return computeSinglePackSellCoins(fallback);
    }
    return 60;
  });

  const avg = perPackValues.reduce((sum, v) => sum + v, 0) / perPackValues.length;
  return Math.max(25, Math.round(avg / 5) * 5);
}
