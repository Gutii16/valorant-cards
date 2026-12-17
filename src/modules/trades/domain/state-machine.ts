export const TRADE_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED",
] as const;

export type TradeStatus = (typeof TRADE_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<TradeStatus, readonly TradeStatus[]> = {
  PENDING: ["ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"],
  ACCEPTED: [],
  REJECTED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export function canTransitionTradeStatus(from: TradeStatus, to: TradeStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isTerminalTradeStatus(status: TradeStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}
