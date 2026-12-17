// Domain boundary for Twitch EventSub Integration (expanded in Phase 7)
export const TWITCH_EVENTSUB_TYPES = [
  "channel.follow",
  "channel.subscribe",
  "channel.subscription.message",
  "channel.subscription.gift",
  "channel.cheer",
  "channel.raid",
] as const;

export type TwitchEventSubType = (typeof TWITCH_EVENTSUB_TYPES)[number];
