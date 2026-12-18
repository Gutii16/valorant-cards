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
  "DUPLICATE_RECYCLE",
  "ACHIEVEMENT_REWARD",
  "EVENT_REWARD",
  "TWITCH_REWARD",
  "ADMIN_CREDIT",
  "ADMIN_DEBIT",
] as const;

export type WalletTxType = (typeof WALLET_TX_TYPES)[number];
