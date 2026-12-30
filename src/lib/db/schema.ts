import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. Users, Roles, Sessions, Stats & System Settings
// ============================================================================

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  twitchId: text("twitch_id").notNull().unique(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  bio: text("bio").notNull().default(""),
  favoriteAgent: text("favorite_agent").notNull().default(""),
  favoriteRole: text("favorite_role").notNull().default(""),
  collectorTitle: text("collector_title").notNull().default(""),
  communityBadge: text("community_badge").notNull().default("FOLLOWER"),
  isProfilePublic: boolean("is_profile_public").notNull().default(true),
  level: integer("level").notNull().default(1),
  xp: bigint("xp", { mode: "number" }).notNull().default(0),
  watchTimeMinutes: integer("watch_time_minutes").notNull().default(0),
  dailyWatchMinutes: integer("daily_watch_minutes").notNull().default(0),
  dailyWatchDay: text("daily_watch_day"),
  streamStreakDays: integer("stream_streak_days").notNull().default(0),
  lastStreamDay: text("last_stream_day"),
  showcaseCardIds: uuid("showcase_card_ids").array().notNull().default([]),
  isBanned: boolean("is_banned").notNull().default(false),
  deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userRoles = pgTable("user_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userSessions = pgTable("user_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  ipHash: text("ip_hash"),
  userAgent: text("user_agent"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userStats = pgTable("user_stats", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  uniqueCardsCount: integer("unique_cards_count").notNull().default(0),
  totalCardsCount: integer("total_cards_count").notNull().default(0),
  legendaryCardsCount: integer("legendary_cards_count").notNull().default(0),
  completedCollectionsCount: integer("completed_collections_count").notNull().default(0),
  packsOpenedCount: integer("packs_opened_count").notNull().default(0),
  albumCompletionBps: integer("album_completion_bps").notNull().default(0),
  pityLegendaryCounter: integer("pity_legendary_counter").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  description: text("description").notNull().default(""),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 2. Catalog: Categories, Rarities, Collections & Cards
// ============================================================================

export const cardCategories = pgTable("card_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("layers"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rarities = pgTable("rarities", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  rankOrder: integer("rank_order").notNull().unique(),
  defaultWeightBps: integer("default_weight_bps").notNull(),
  colorHex: text("color_hex").notNull(),
  effectStyle: text("effect_style").notNull().default("standard"),
  xpNewCard: integer("xp_new_card").notNull().default(25),
  xpDuplicate: integer("xp_duplicate").notNull().default(5),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  bannerImageUrl: text("banner_image_url"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  participationRules: jsonb("participation_rules").notNull().default({}),
  isActive: boolean("is_active").notNull().default(true),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const collections = pgTable("collections", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  season: text("season").notNull().default("S01"),
  coverImageUrl: text("cover_image_url"),
  countsForMainAlbum: boolean("counts_for_main_album").notNull().default(true),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  isActive: boolean("is_active").notNull().default(true),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cards = pgTable("cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => cardCategories.id, { onDelete: "restrict" }),
  subcategory: text("subcategory"),
  rarityId: uuid("rarity_id")
    .notNull()
    .references(() => rarities.id, { onDelete: "restrict" }),
  frontImageUrl: text("front_image_url").notNull(),
  backImageUrl: text("back_image_url"),
  season: text("season").notNull().default("S01"),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  countsForMainAlbum: boolean("counts_for_main_album").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  metadata: jsonb("metadata").notNull().default({}),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const collectionCards = pgTable("collection_cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  collectionId: uuid("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "restrict" }),
  slotNumber: integer("slot_number").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 3. Economy, Packs & Inventory
// ============================================================================

export const walletAccounts = pgTable("wallet_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "restrict" }),
  balance: bigint("balance", { mode: "number" }).notNull().default(0),
  lifetimeEarned: bigint("lifetime_earned", { mode: "number" }).notNull().default(0),
  lifetimeSpent: bigint("lifetime_spent", { mode: "number" }).notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletTransactions = pgTable("wallet_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAccountId: uuid("wallet_account_id")
    .notNull()
    .references(() => walletAccounts.id, { onDelete: "restrict" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  amount: bigint("amount", { mode: "number" }).notNull(),
  balanceAfter: bigint("balance_after", { mode: "number" }).notNull(),
  txType: text("tx_type").notNull(),
  reason: text("reason").notNull(),
  referenceType: text("reference_type"),
  referenceId: uuid("reference_id"),
  idempotencyKey: text("idempotency_key"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packs = pgTable("packs", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  packType: text("pack_type").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  imageUrl: text("image_url"),
  cardsCount: integer("cards_count").notNull(),
  costGutocoins: bigint("cost_gutocoins", { mode: "number" }).notNull().default(0),
  useGlobalRarityWeights: boolean("use_global_rarity_weights").notNull().default(true),
  guaranteedMinRarityId: uuid("guaranteed_min_rarity_id").references(() => rarities.id, {
    onDelete: "restrict",
  }),
  guaranteedSlots: integer("guaranteed_slots").notNull().default(0),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packRarityWeights = pgTable(
  "pack_rarity_weights",
  {
    packId: uuid("pack_id")
      .notNull()
      .references(() => packs.id, { onDelete: "cascade" }),
    rarityId: uuid("rarity_id")
      .notNull()
      .references(() => rarities.id, { onDelete: "restrict" }),
    weightBps: integer("weight_bps").notNull(),
  },
  (table) => [primaryKey({ columns: [table.packId, table.rarityId] })],
);

export const packCardPools = pgTable("pack_card_pools", {
  id: uuid("id").defaultRandom().primaryKey(),
  packId: uuid("pack_id")
    .notNull()
    .references(() => packs.id, { onDelete: "cascade" }),
  collectionId: uuid("collection_id").references(() => collections.id, { onDelete: "restrict" }),
  categoryId: uuid("category_id").references(() => cardCategories.id, { onDelete: "restrict" }),
  cardId: uuid("card_id").references(() => cards.id, { onDelete: "restrict" }),
  weightMultiplier: integer("weight_multiplier").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packOpenings = pgTable("pack_openings", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  packId: uuid("pack_id")
    .notNull()
    .references(() => packs.id, { onDelete: "restrict" }),
  idempotencyKey: text("idempotency_key").notNull(),
  costPaid: bigint("cost_paid", { mode: "number" }).notNull().default(0),
  walletTransactionId: uuid("wallet_transaction_id").references(() => walletTransactions.id, {
    onDelete: "restrict",
  }),
  source: text("source").notNull().default("PURCHASE"),
  rarityWeightsSnapshot: jsonb("rarity_weights_snapshot").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packOpeningItems = pgTable("pack_opening_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  packOpeningId: uuid("pack_opening_id")
    .notNull()
    .references(() => packOpenings.id, { onDelete: "restrict" }),
  slotIndex: integer("slot_index").notNull(),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "restrict" }),
  rarityId: uuid("rarity_id")
    .notNull()
    .references(() => rarities.id, { onDelete: "restrict" }),
  wasNewDiscovery: boolean("was_new_discovery").notNull().default(false),
  rolledBps: integer("rolled_bps").notNull(),
  wasGuaranteedSlot: boolean("was_guaranteed_slot").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userPackVouchers = pgTable("user_pack_vouchers", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  voucherType: text("voucher_type").notNull(),
  label: text("label").notNull(),
  allowedPackCodes: text("allowed_pack_codes").array().notNull(),
  source: text("source").notNull(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  redeemedOpeningId: uuid("redeemed_opening_id").references(() => packOpenings.id, {
    onDelete: "set null",
  }),
  redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userInventory = pgTable(
  "user_inventory",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull().default(0),
    lockedQuantity: integer("locked_quantity").notNull().default(0),
    firstAcquiredAt: timestamp("first_acquired_at", { withTimezone: true }).notNull().defaultNow(),
    lastAcquiredAt: timestamp("last_acquired_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.cardId] })],
);

export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "restrict" }),
  delta: integer("delta").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  movementType: text("movement_type").notNull(),
  referenceType: text("reference_type"),
  referenceId: uuid("reference_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 4. Trades, Achievements, Events, Twitch & Audit
// ============================================================================

export const trades = pgTable("trades", {
  id: uuid("id").defaultRandom().primaryKey(),
  initiatorUserId: uuid("initiator_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  recipientUserId: uuid("recipient_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("PENDING"),
  note: text("note").notNull().default(""),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tradeItems = pgTable("trade_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  tradeId: uuid("trade_id")
    .notNull()
    .references(() => trades.id, { onDelete: "cascade" }),
  ownerUserId: uuid("owner_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const achievements = pgTable("achievements", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("trophy"),
  ruleType: text("rule_type").notNull(),
  ruleConfig: jsonb("rule_config").notNull().default({}),
  rewardGutocoins: bigint("reward_gutocoins", { mode: "number" }).notNull().default(0),
  rewardXp: integer("reward_xp").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementId: uuid("achievement_id")
      .notNull()
      .references(() => achievements.id, { onDelete: "restrict" }),
    progressValue: integer("progress_value").notNull().default(0),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
    rewardClaimedAt: timestamp("reward_claimed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.achievementId] })],
);

export const eventRewards = pgTable("event_rewards", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  rewardType: text("reward_type").notNull(),
  rewardConfig: jsonb("reward_config").notNull(),
  maxClaimsPerUser: integer("max_claims_per_user").notNull().default(1),
  globalCap: integer("global_cap"),
  claimedCount: integer("claimed_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const eventClaims = pgTable("event_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventRewardId: uuid("event_reward_id")
    .notNull()
    .references(() => eventRewards.id, { onDelete: "restrict" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  idempotencyKey: text("idempotency_key").notNull(),
  claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userDailyMissionClaims = pgTable("user_daily_mission_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  missionDate: text("mission_date").notNull(),
  missionCode: text("mission_code").notNull(),
  rewardGutocoins: integer("reward_gutocoins").notNull().default(0),
  rewardPackCode: text("reward_pack_code"),
  claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const twitchRewardRules = pgTable("twitch_reward_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventType: text("event_type").notNull(),
  name: text("name").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(false),
  conditions: jsonb("conditions").notNull().default({}),
  rewardType: text("reward_type").notNull(),
  rewardConfig: jsonb("reward_config").notNull(),
  cooldownSeconds: integer("cooldown_seconds").notNull().default(0),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const twitchEvents = pgTable("twitch_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  twitchMessageId: text("twitch_message_id").notNull().unique(),
  eventType: text("event_type").notNull(),
  twitchUserId: text("twitch_user_id"),
  resolvedUserId: uuid("resolved_user_id").references(() => users.id, { onDelete: "set null" }),
  messageTimestamp: timestamp("message_timestamp", { withTimezone: true }).notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("RECEIVED"),
  ruleId: uuid("rule_id").references(() => twitchRewardRules.id, { onDelete: "set null" }),
  errorMessage: text("error_message"),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  reason: text("reason"),
  beforeState: jsonb("before_state"),
  afterState: jsonb("after_state"),
  ipHash: text("ip_hash"),
  requestId: text("request_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
