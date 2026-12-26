import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "@/lib/http/errors";
import {
  type CardCategoryCode,
  type RarityCode,
  type RarityWeightEntry,
} from "@/modules/cards/domain/rarities";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import {
  assertPackAvailable,
  computeNextPityCounter,
  computePackBundlePricing,
  computePityStatus,
  isPackAvailableAt,
  rollPackSlots,
  type PackBundleQuantity,
  type PackCatalogDto,
  type PityStatusDto,
  type PoolCardCandidate,
} from "@/modules/packs/domain/pack-engine";
import { computePackVoucherSellValue, type PackType } from "@/modules/packs/domain/types";
import { notifyDiscordLegendaryPull } from "@/modules/twitch/infrastructure/discord-webhook";
import { computeLevelFromXp } from "@/modules/users/domain/level";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 5-minute in-memory TTL cache for static pack roll pools (avoids re-fetching 4,897 cards on every pack open)
const PACK_POOL_CACHE_TTL_MS = 5 * 60 * 1000;
interface CachedPackPool {
  expiresAt: number;
  effectiveWeights: RarityWeightEntry[];
  guaranteedMinRankOrder: number | null;
  poolCandidates: PoolCardCandidate[];
}
const packPoolCache = new Map<string, CachedPackPool>();

export function invalidatePackPoolCache() {
  packPoolCache.clear();
}

async function resolvePackRollContextTx(
  tx: DbTx,
  pack: {
    id: string;
    useGlobalRarityWeights: boolean;
    guaranteedMinRarityId: string | null;
  },
): Promise<{
  effectiveWeights: RarityWeightEntry[];
  guaranteedMinRankOrder: number | null;
  poolCandidates: PoolCardCandidate[];
}> {
  const nowMs = Date.now();
  const cached = packPoolCache.get(pack.id);
  if (cached && cached.expiresAt > nowMs) {
    return {
      effectiveWeights: cached.effectiveWeights,
      guaranteedMinRankOrder: cached.guaranteedMinRankOrder,
      poolCandidates: cached.poolCandidates,
    };
  }

  const [rarityRows, customWeights, poolRows] = await Promise.all([
    tx
      .select()
      .from(schema.rarities)
      .where(eq(schema.rarities.isActive, true))
      .orderBy(asc(schema.rarities.rankOrder)),
    pack.useGlobalRarityWeights
      ? Promise.resolve([])
      : tx
          .select()
          .from(schema.packRarityWeights)
          .where(eq(schema.packRarityWeights.packId, pack.id)),
    tx
      .select()
      .from(schema.packCardPools)
      .where(eq(schema.packCardPools.packId, pack.id)),
  ]);

  const customWeightMap = new Map(customWeights.map((w) => [w.rarityId, w.weightBps]));
  const effectiveWeights: RarityWeightEntry[] = rarityRows.map((r) => ({
    rarityId: r.id,
    code: r.code as RarityCode,
    rankOrder: r.rankOrder,
    weightBps: pack.useGlobalRarityWeights
      ? r.defaultWeightBps
      : (customWeightMap.get(r.id) ?? 0),
  }));

  const guaranteedMinRarity = pack.guaranteedMinRarityId
    ? rarityRows.find((r) => r.id === pack.guaranteedMinRarityId) ?? null
    : null;

  const collectionIds = poolRows
    .map((p) => p.collectionId)
    .filter((id): id is string => id !== null);
  const categoryIds = poolRows
    .map((p) => p.categoryId)
    .filter((id): id is string => id !== null);
  const explicitCardIds = poolRows
    .map((p) => p.cardId)
    .filter((id): id is string => id !== null);

  const poolCardFilters: SQL[] = [];
  if (explicitCardIds.length > 0) poolCardFilters.push(inArray(schema.cards.id, explicitCardIds));
  if (categoryIds.length > 0) poolCardFilters.push(inArray(schema.cards.categoryId, categoryIds));
  if (collectionIds.length > 0) {
    poolCardFilters.push(
      sql`EXISTS (
        SELECT 1 FROM ${schema.collectionCards}
        WHERE ${schema.collectionCards.cardId} = ${schema.cards.id}
          AND ${inArray(schema.collectionCards.collectionId, collectionIds)}
      )`,
    );
  }

  const poolWhereFilter =
    poolRows.length > 0 && poolCardFilters.length > 0 ? or(...poolCardFilters) : undefined;

  const [allActiveCards, collectionMembership] = await Promise.all([
    tx
      .select({
        cardId: schema.cards.id,
        code: schema.cards.code,
        name: schema.cards.name,
        description: schema.cards.description,
        subcategory: schema.cards.subcategory,
        frontImageUrl: schema.cards.frontImageUrl,
        backImageUrl: schema.cards.backImageUrl,
        season: schema.cards.season,
        categoryId: schema.cardCategories.id,
        categoryCode: schema.cardCategories.code,
        categoryName: schema.cardCategories.name,
        categoryIcon: schema.cardCategories.icon,
        rarityId: schema.rarities.id,
        rarityCode: schema.rarities.code,
        rarityName: schema.rarities.name,
        rarityRankOrder: schema.rarities.rankOrder,
        rarityColorHex: schema.rarities.colorHex,
        rarityEffectStyle: schema.rarities.effectStyle,
        xpNewCard: schema.rarities.xpNewCard,
        xpDuplicate: schema.rarities.xpDuplicate,
      })
      .from(schema.cards)
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(
          eq(schema.cards.isActive, true),
          isNull(schema.cards.deletedAt),
          eq(schema.cardCategories.isActive, true),
          eq(schema.rarities.isActive, true),
          ...(poolWhereFilter ? [poolWhereFilter] : []),
        ),
      ),
    collectionIds.length > 0
      ? tx
          .select({
            cardId: schema.collectionCards.cardId,
            collectionId: schema.collectionCards.collectionId,
          })
          .from(schema.collectionCards)
          .where(inArray(schema.collectionCards.collectionId, collectionIds))
      : Promise.resolve([]),
  ]);

  const cardCollectionsMap = new Map<string, Set<string>>();
  for (const rel of collectionMembership) {
    const set = cardCollectionsMap.get(rel.cardId) ?? new Set<string>();
    set.add(rel.collectionId);
    cardCollectionsMap.set(rel.cardId, set);
  }

  const candidateMap = new Map<string, PoolCardCandidate>();
  for (const row of allActiveCards) {
    let matchedMultiplier = 0;
    if (poolRows.length === 0) {
      matchedMultiplier = 100;
    } else {
      for (const rule of poolRows) {
        const matchCollection =
          !rule.collectionId ||
          (cardCollectionsMap.get(row.cardId)?.has(rule.collectionId) ?? false);
        const matchCategory = !rule.categoryId || row.categoryId === rule.categoryId;
        const matchCard = !rule.cardId || row.cardId === rule.cardId;
        if (matchCollection && matchCategory && matchCard) {
          matchedMultiplier = Math.max(matchedMultiplier, rule.weightMultiplier);
        }
      }
    }

    if (
      matchedMultiplier > 0 &&
      (explicitCardIds.length > 0 ||
        categoryIds.length > 0 ||
        collectionIds.length > 0 ||
        poolRows.length === 0)
    ) {
      candidateMap.set(row.cardId, {
        cardId: row.cardId,
        code: row.code,
        name: row.name,
        description: row.description,
        categoryCode: row.categoryCode as CardCategoryCode,
        categoryName: row.categoryName,
        categoryIcon: row.categoryIcon,
        subcategory: row.subcategory,
        rarityId: row.rarityId,
        rarityCode: row.rarityCode as RarityCode,
        rarityName: row.rarityName,
        rarityRankOrder: row.rarityRankOrder,
        rarityColorHex: row.rarityColorHex,
        rarityEffectStyle: row.rarityEffectStyle,
        frontImageUrl: row.frontImageUrl,
        backImageUrl: row.backImageUrl,
        season: row.season,
        xpNewCard: row.xpNewCard,
        xpDuplicate: row.xpDuplicate,
        weightMultiplier: matchedMultiplier,
      });
    }
  }

  const resolved = {
    effectiveWeights,
    guaranteedMinRankOrder: guaranteedMinRarity?.rankOrder ?? null,
    poolCandidates: Array.from(candidateMap.values()),
  };
  packPoolCache.set(pack.id, { ...resolved, expiresAt: nowMs + PACK_POOL_CACHE_TTL_MS });
  return resolved;
}

export interface OpenedCardDto {
  slotIndex: number;
  wasNewDiscovery: boolean;
  wasGuaranteedSlot: boolean;
  newQuantity: number;
  card: {
    id: string;
    code: string;
    name: string;
    description: string;
    categoryCode: CardCategoryCode;
    categoryName: string;
    subcategory: string | null;
    rarityCode: RarityCode;
    rarityName: string;
    rarityColorHex: string;
    frontImageUrl: string;
    backImageUrl: string | null;
    season: string;
  };
}

export const DEFAULT_FREE_PACK_COOLDOWN_SECONDS = 600; // 10 minutes (shared between Web and !pack)

export type PackOpeningMode = "PURCHASE" | "FREE_COOLDOWN" | "VOUCHER";

export interface FreePackCooldownDto {
  cooldownSeconds: number;
  canClaim: boolean;
  nextClaimAt: string | null;
  remainingSeconds: number;
}

export interface PackVoucherDto {
  id: string;
  voucherType: string;
  label: string;
  allowedPackCodes: string[];
  source: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface WatchTimeGateDto {
  watchedMinutes: number;
  requiredMinutes: number;
  isUnlocked: boolean;
}

export const DEFAULT_MIN_WATCH_MINUTES_FOR_PACKS = 30;

type PacksDbTx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

async function assertUserWatchTimeUnlockedTx(tx: PacksDbTx, userId: string): Promise<void> {
  const [watchSettingRows, userWatchRows, adminRoleRows] = await Promise.all([
    tx
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "min_watch_minutes_for_packs"))
      .limit(1),
    tx
      .select({ watchTimeMinutes: schema.users.watchTimeMinutes })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1),
    tx
      .select({ role: schema.userRoles.role })
      .from(schema.userRoles)
      .where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.role, "ADMIN")))
      .limit(1),
  ]);

  const rawMin = watchSettingRows[0]?.value;
  const requiredMinutes =
    typeof rawMin === "number" && Number.isInteger(rawMin) && rawMin >= 0
      ? rawMin
      : DEFAULT_MIN_WATCH_MINUTES_FOR_PACKS;
  const watchedMinutes = userWatchRows[0]?.watchTimeMinutes ?? 0;
  const isAdminUser = Boolean(adminRoleRows[0]);

  if (!isAdminUser && requiredMinutes > 0 && watchedMinutes < requiredMinutes) {
    throw new ForbiddenError(
      `Necesitas ver al menos ${requiredMinutes} minutos el directo de @gutaardo16_ en Twitch para poder abrir packs en la web (llevas ${watchedMinutes}/${requiredMinutes} min).`,
    );
  }
}

export function formatRemainingCooldownEs(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins <= 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

export function computeFreePackCooldownStatus(params: {
  lastFreeOpenedAt: Date | null;
  cooldownSeconds: number;
  now?: Date;
}): FreePackCooldownDto {
  const nowMs = (params.now ?? new Date()).getTime();
  const cooldownMs = Math.max(60, params.cooldownSeconds) * 1000;
  if (!params.lastFreeOpenedAt) {
    return {
      cooldownSeconds: params.cooldownSeconds,
      canClaim: true,
      nextClaimAt: null,
      remainingSeconds: 0,
    };
  }
  const nextAtMs = params.lastFreeOpenedAt.getTime() + cooldownMs;
  const remainingMs = nextAtMs - nowMs;
  if (remainingMs <= 0) {
    return {
      cooldownSeconds: params.cooldownSeconds,
      canClaim: true,
      nextClaimAt: null,
      remainingSeconds: 0,
    };
  }
  return {
    cooldownSeconds: params.cooldownSeconds,
    canClaim: false,
    nextClaimAt: new Date(nextAtMs).toISOString(),
    remainingSeconds: Math.ceil(remainingMs / 1000),
  };
}

export interface PackOpeningResultDto {
  openingId: string;
  replayed: boolean;
  source?: string;
  pack: {
    id: string;
    code: string;
    name: string;
    packType: PackType;
  };
  costPaid: number;
  balanceAfter: number;
  xpGained: number;
  newLevel: number;
  openedAt: string;
  albumProgress?: {
    uniqueMainCards: number;
    totalMainCards: number;
    completionPct: number;
  };
  pity?: PityStatusDto & { wasHardPityTriggered: boolean };
  items: OpenedCardDto[];
}

export interface PackOpeningHistoryItem {
  id: string;
  packCode: string;
  packName: string;
  costPaid: number;
  source: string;
  openedAt: string;
  cardsCount: number;
  newDiscoveriesCount: number;
  highestRarityCode: RarityCode;
}

/**
 * Recomputes authoritative user_stats inside the active transaction after inventory changes.
 */
export async function refreshUserStatsTx(
  tx: DbTx,
  userId: string,
): Promise<{ uniqueMainCards: number; totalMainCards: number; completionPct: number }> {
  const [invSummary, mainCatalogSummary, mainOwnedSummary, completedCollections, packsCount] =
    await Promise.all([
      tx
        .select({
          uniqueCards: sql<number>`COUNT(*) FILTER (WHERE ${schema.userInventory.quantity} > 0)::int`,
          totalCards: sql<number>`COALESCE(SUM(${schema.userInventory.quantity}), 0)::int`,
          legendaryCards: sql<number>`COUNT(*) FILTER (WHERE ${schema.userInventory.quantity} > 0 AND ${schema.rarities.code} = 'LEGENDARY')::int`,
        })
        .from(schema.userInventory)
        .innerJoin(schema.cards, eq(schema.userInventory.cardId, schema.cards.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            eq(schema.userInventory.userId, userId),
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
          ),
        ),
      tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.cards)
        .where(
          and(
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.cards.countsForMainAlbum, true),
          ),
        ),
      tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.userInventory)
        .innerJoin(schema.cards, eq(schema.userInventory.cardId, schema.cards.id))
        .where(
          and(
            eq(schema.userInventory.userId, userId),
            sql`${schema.userInventory.quantity} > 0`,
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.cards.countsForMainAlbum, true),
          ),
        ),
      tx.execute<{ completed: number }>(sql`
        SELECT COUNT(*)::int AS completed
        FROM (
          SELECT cc.collection_id,
                 COUNT(cc.card_id) AS total_cards,
                 COUNT(ui.card_id) FILTER (WHERE ui.quantity > 0) AS owned_cards
          FROM public.collection_cards cc
          INNER JOIN public.collections col ON col.id = cc.collection_id
          INNER JOIN public.cards c ON c.id = cc.card_id
          LEFT JOIN public.user_inventory ui
            ON ui.card_id = cc.card_id AND ui.user_id = ${userId}::uuid
          WHERE col.is_active = TRUE
            AND col.deleted_at IS NULL
            AND c.is_active = TRUE
            AND c.deleted_at IS NULL
          GROUP BY cc.collection_id
          HAVING COUNT(cc.card_id) > 0
             AND COUNT(cc.card_id) = COUNT(ui.card_id) FILTER (WHERE ui.quantity > 0)
        ) sub
      `),
      tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.packOpenings)
        .where(eq(schema.packOpenings.userId, userId)),
    ]);

  const uniqueCardsCount = invSummary[0]?.uniqueCards ?? 0;
  const totalCardsCount = invSummary[0]?.totalCards ?? 0;
  const legendaryCardsCount = invSummary[0]?.legendaryCards ?? 0;
  const totalMainCards = mainCatalogSummary[0]?.count ?? 0;
  const ownedMainCards = mainOwnedSummary[0]?.count ?? 0;
  const completedRow = completedCollections[0];
  const completedCollectionsCount = completedRow?.completed ?? 0;
  const packsOpenedCount = packsCount[0]?.count ?? 0;

  const albumCompletionBps =
    totalMainCards === 0
      ? 0
      : Math.min(10_000, Math.round((ownedMainCards * 10_000) / totalMainCards));

  await tx
    .insert(schema.userStats)
    .values({
      userId,
      uniqueCardsCount,
      totalCardsCount,
      legendaryCardsCount,
      completedCollectionsCount,
      packsOpenedCount,
      albumCompletionBps,
    })
    .onConflictDoUpdate({
      target: schema.userStats.userId,
      set: {
        uniqueCardsCount,
        totalCardsCount,
        legendaryCardsCount,
        completedCollectionsCount,
        packsOpenedCount,
        albumCompletionBps,
      },
    });

  return {
    uniqueMainCards: ownedMainCards,
    totalMainCards,
    completionPct: Number((albumCompletionBps / 100).toFixed(1)),
  };
}

export async function grantPackVouchersTx(
  tx: DbTx,
  params: {
    userId: string;
    voucherType: "WELCOME_BASIC" | "TWITCH_SUB_CHOICE" | "TWITCH_BITS_SPECIAL" | "ADMIN_GIFT";
    label: string;
    allowedPackCodes: string[];
    source: "WELCOME" | "TWITCH_SUB" | "TWITCH_BITS" | "ADMIN" | "EVENT";
    count: number;
    idempotencyBaseKey: string;
    expiresAt?: Date | null;
  },
): Promise<number> {
  const safeCount = Math.max(1, Math.min(20, Math.floor(params.count)));
  let created = 0;

  for (let i = 0; i < safeCount; i++) {
    const key = safeCount === 1 ? params.idempotencyBaseKey : `${params.idempotencyBaseKey}:${i + 1}`;
    const inserted = await tx
      .insert(schema.userPackVouchers)
      .values({
        userId: params.userId,
        voucherType: params.voucherType,
        label: params.label,
        allowedPackCodes: params.allowedPackCodes,
        source: params.source,
        idempotencyKey: key,
        expiresAt: params.expiresAt ?? null,
      })
      .onConflictDoNothing({ target: schema.userPackVouchers.idempotencyKey })
      .returning({ id: schema.userPackVouchers.id });

    if (inserted[0]) {
      created += 1;
    }
  }

  return created;
}

export class DrizzlePacksRepository {
  async listPacksCatalog(): Promise<PackCatalogDto[]> {
    const db = getDb();
    const now = new Date();

    const [packRows, rarityRows, customWeightRows] = await Promise.all([
      db
        .select()
        .from(schema.packs)
        .where(and(eq(schema.packs.isActive, true), isNull(schema.packs.deletedAt)))
        .orderBy(asc(schema.packs.costGutocoins), asc(schema.packs.name)),
      db
        .select()
        .from(schema.rarities)
        .where(eq(schema.rarities.isActive, true))
        .orderBy(asc(schema.rarities.rankOrder)),
      db.select().from(schema.packRarityWeights),
    ]);

    const rarityById = new Map(rarityRows.map((r) => [r.id, r]));
    const customWeightsByPackId = new Map<string, Map<string, number>>();
    for (const cw of customWeightRows) {
      const map = customWeightsByPackId.get(cw.packId) ?? new Map<string, number>();
      map.set(cw.rarityId, cw.weightBps);
      customWeightsByPackId.set(cw.packId, map);
    }

    return packRows.map((pack) => {
      const customMap = customWeightsByPackId.get(pack.id);
      const probabilities = rarityRows.map((r) => {
        const weightBps = pack.useGlobalRarityWeights
          ? r.defaultWeightBps
          : (customMap?.get(r.id) ?? 0);
        return {
          rarityId: r.id,
          code: r.code as RarityCode,
          name: r.name,
          colorHex: r.colorHex,
          weightBps,
          probabilityPct: Number((weightBps / 100).toFixed(2)),
        };
      });

      const minRarity = pack.guaranteedMinRarityId
        ? rarityById.get(pack.guaranteedMinRarityId) ?? null
        : null;

      return {
        id: pack.id,
        code: pack.code,
        packType: pack.packType as PackType,
        name: pack.name,
        description: pack.description,
        imageUrl: pack.imageUrl,
        cardsCount: pack.cardsCount,
        costGutocoins: pack.costGutocoins,
        guaranteedSlots: pack.guaranteedSlots,
        guaranteedMinRarity: minRarity
          ? {
              id: minRarity.id,
              code: minRarity.code as RarityCode,
              name: minRarity.name,
              colorHex: minRarity.colorHex,
            }
          : null,
        startsAt: pack.startsAt ? pack.startsAt.toISOString() : null,
        endsAt: pack.endsAt ? pack.endsAt.toISOString() : null,
        isAvailableNow: isPackAvailableAt(pack, now),
        probabilities,
      };
    });
  }

  async getFreePackCooldownSeconds(): Promise<number> {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "free_pack_cooldown_seconds"))
      .limit(1);

    const val = rows[0]?.value;
    if (typeof val === "number" && Number.isInteger(val) && val >= 60 && val <= 86400) {
      return val;
    }
    return DEFAULT_FREE_PACK_COOLDOWN_SECONDS;
  }

  async getFreePackCooldownStatus(userId: string): Promise<FreePackCooldownDto> {
    const db = getDb();
    const [cooldownSeconds, lastFreeRows] = await Promise.all([
      this.getFreePackCooldownSeconds(),
      db
        .select({ openedAt: schema.packOpenings.openedAt })
        .from(schema.packOpenings)
        .where(
          and(
            eq(schema.packOpenings.userId, userId),
            eq(schema.packOpenings.source, "FREE_COOLDOWN"),
          ),
        )
        .orderBy(desc(schema.packOpenings.openedAt))
        .limit(1),
    ]);

    return computeFreePackCooldownStatus({
      lastFreeOpenedAt: lastFreeRows[0]?.openedAt ?? null,
      cooldownSeconds,
    });
  }

  async getPityStatus(userId: string): Promise<PityStatusDto> {
    const db = getDb();
    const rows = await db
      .select({ pityLegendaryCounter: schema.userStats.pityLegendaryCounter })
      .from(schema.userStats)
      .where(eq(schema.userStats.userId, userId))
      .limit(1);

    return computePityStatus(rows[0]?.pityLegendaryCounter ?? 0);
  }

  async getUserWatchTimeGate(userId: string): Promise<WatchTimeGateDto> {
    const db = getDb();
    const [settingRows, userRows, adminRoleRows] = await Promise.all([
      db
        .select({ value: schema.systemSettings.value })
        .from(schema.systemSettings)
        .where(eq(schema.systemSettings.key, "min_watch_minutes_for_packs"))
        .limit(1),
      db
        .select({ watchTimeMinutes: schema.users.watchTimeMinutes })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1),
      db
        .select({ role: schema.userRoles.role })
        .from(schema.userRoles)
        .where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.role, "ADMIN")))
        .limit(1),
    ]);

    const rawMin = settingRows[0]?.value;
    const requiredMinutes =
      typeof rawMin === "number" && Number.isInteger(rawMin) && rawMin >= 0
        ? rawMin
        : DEFAULT_MIN_WATCH_MINUTES_FOR_PACKS;
    const watchedMinutes = userRows[0]?.watchTimeMinutes ?? 0;
    const isAdminUser = Boolean(adminRoleRows[0]);

    return {
      watchedMinutes,
      requiredMinutes,
      isUnlocked: isAdminUser || requiredMinutes <= 0 || watchedMinutes >= requiredMinutes,
    };
  }

  async listPendingVouchers(userId: string): Promise<PackVoucherDto[]> {
    const db = getDb();
    const now = new Date();
    const rows = await db
      .select()
      .from(schema.userPackVouchers)
      .where(
        and(
          eq(schema.userPackVouchers.userId, userId),
          isNull(schema.userPackVouchers.redeemedAt),
        ),
      )
      .orderBy(asc(schema.userPackVouchers.createdAt));

    return rows
      .filter((r) => !r.expiresAt || r.expiresAt.getTime() > now.getTime())
      .map((r) => ({
        id: r.id,
        voucherType: r.voucherType,
        label: r.label,
        allowedPackCodes: r.allowedPackCodes,
        source: r.source,
        createdAt: r.createdAt.toISOString(),
        expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
      }));
  }

  async openPackAtomically(params: {
    userId: string;
    packIdOrCode: string;
    idempotencyKey: string;
    mode?: PackOpeningMode;
    voucherId?: string;
    skipWatchTimeGate?: boolean;
  }): Promise<PackOpeningResultDto> {
    const db = getDb();
    const mode: PackOpeningMode = params.mode ?? "PURCHASE";
    const isUuid = UUID_REGEX.test(params.packIdOrCode);

    return db.transaction(async (tx) => {
      // 1. Lock user's wallet first to serialize concurrent pack openings & prevent double-spend
      const lockedWallets = await tx
        .select({
          id: schema.walletAccounts.id,
          balance: schema.walletAccounts.balance,
        })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, params.userId))
        .for("update");

      const wallet = lockedWallets[0];
      if (!wallet) {
        throw new NotFoundError("Cuenta de GutoCredits no encontrada");
      }

      // 2. Idempotency check AFTER acquiring wallet lock
      const existingOpeningRows = await tx
        .select({
          id: schema.packOpenings.id,
          packId: schema.packOpenings.packId,
          costPaid: schema.packOpenings.costPaid,
          openedAt: schema.packOpenings.openedAt,
          packCode: schema.packs.code,
          packName: schema.packs.name,
          packType: schema.packs.packType,
        })
        .from(schema.packOpenings)
        .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
        .where(
          and(
            eq(schema.packOpenings.userId, params.userId),
            eq(schema.packOpenings.idempotencyKey, params.idempotencyKey),
          ),
        )
        .limit(1);

      if (existingOpeningRows[0]) {
        const existing = existingOpeningRows[0];
        const [itemRows, userRows] = await Promise.all([
          tx
            .select({
              slotIndex: schema.packOpeningItems.slotIndex,
              wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
              wasGuaranteedSlot: schema.packOpeningItems.wasGuaranteedSlot,
              cardId: schema.cards.id,
              cardCode: schema.cards.code,
              cardName: schema.cards.name,
              cardDescription: schema.cards.description,
              subcategory: schema.cards.subcategory,
              frontImageUrl: schema.cards.frontImageUrl,
              backImageUrl: schema.cards.backImageUrl,
              season: schema.cards.season,
              categoryCode: schema.cardCategories.code,
              categoryName: schema.cardCategories.name,
              rarityCode: schema.rarities.code,
              rarityName: schema.rarities.name,
              rarityColorHex: schema.rarities.colorHex,
              currentQuantity: schema.userInventory.quantity,
            })
            .from(schema.packOpeningItems)
            .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
            .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
            .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
            .leftJoin(
              schema.userInventory,
              and(
                eq(schema.userInventory.userId, params.userId),
                eq(schema.userInventory.cardId, schema.cards.id),
              ),
            )
            .where(eq(schema.packOpeningItems.packOpeningId, existing.id))
            .orderBy(asc(schema.packOpeningItems.slotIndex)),
          tx
            .select({ level: schema.users.level })
            .from(schema.users)
            .where(eq(schema.users.id, params.userId))
            .limit(1),
        ]);

        return {
          openingId: existing.id,
          replayed: true,
          pack: {
            id: existing.packId,
            code: existing.packCode,
            name: existing.packName,
            packType: existing.packType as PackType,
          },
          costPaid: existing.costPaid,
          balanceAfter: wallet.balance,
          xpGained: 0,
          newLevel: userRows[0]?.level ?? 1,
          openedAt: existing.openedAt.toISOString(),
          items: itemRows.map((row) => ({
            slotIndex: row.slotIndex,
            wasNewDiscovery: row.wasNewDiscovery,
            wasGuaranteedSlot: row.wasGuaranteedSlot,
            newQuantity: row.currentQuantity ?? 1,
            card: {
              id: row.cardId,
              code: row.cardCode,
              name: row.cardName,
              description: row.cardDescription,
              categoryCode: row.categoryCode as CardCategoryCode,
              categoryName: row.categoryName,
              subcategory: row.subcategory,
              rarityCode: row.rarityCode as RarityCode,
              rarityName: row.rarityName,
              rarityColorHex: row.rarityColorHex,
              frontImageUrl: row.frontImageUrl,
              backImageUrl: row.backImageUrl,
              season: row.season,
            },
          })),
        };
      }

      // 3. Enforce minimum 30-min Twitch watch-time on ALL web pack openings
      // (PURCHASE, FREE_COOLDOWN, and VOUCHER). ADMIN & direct !pack bot calls are exempt.
      if (!params.skipWatchTimeGate) {
        await assertUserWatchTimeUnlockedTx(tx, params.userId);
      }

      const packRows = await tx
        .select()
        .from(schema.packs)
        .where(
          isUuid
            ? eq(schema.packs.id, params.packIdOrCode)
            : eq(schema.packs.code, params.packIdOrCode),
        )
        .limit(1);

      const pack = packRows[0];
      if (!pack) {
        throw new NotFoundError("Pack no encontrado");
      }

      assertPackAvailable(pack);

      // 3b. Enforce mode-specific rules (shared 15-min free cooldown or atomic voucher lock)
      let lockedVoucherId: string | null = null;
      let openingSource: string = "PURCHASE";
      let effectiveCost = pack.costGutocoins;

      if (mode === "FREE_COOLDOWN") {
        if (pack.code !== "BASIC_PACK") {
          throw new ValidationError("El pack gratis cada 10 minutos corresponde únicamente al pack Básico (5 cartas).");
        }
        const [settingRows, lastFreeRows] = await Promise.all([
          tx
            .select({ value: schema.systemSettings.value })
            .from(schema.systemSettings)
            .where(eq(schema.systemSettings.key, "free_pack_cooldown_seconds"))
            .limit(1),
          tx
            .select({ openedAt: schema.packOpenings.openedAt })
            .from(schema.packOpenings)
            .where(
              and(
                eq(schema.packOpenings.userId, params.userId),
                eq(schema.packOpenings.source, "FREE_COOLDOWN"),
              ),
            )
            .orderBy(desc(schema.packOpenings.openedAt))
            .limit(1),
        ]);

        const rawCooldown = settingRows[0]?.value;
        const cooldownSeconds =
          typeof rawCooldown === "number" && Number.isInteger(rawCooldown) && rawCooldown >= 60
            ? rawCooldown
            : DEFAULT_FREE_PACK_COOLDOWN_SECONDS;

        const status = computeFreePackCooldownStatus({
          lastFreeOpenedAt: lastFreeRows[0]?.openedAt ?? null,
          cooldownSeconds,
        });

        if (!status.canClaim) {
          const pretty = formatRemainingCooldownEs(status.remainingSeconds);
          throw new RateLimitError(
            `Tu próximo pack gratis estará listo en ${pretty}.`,
            {
              remainingSeconds: status.remainingSeconds,
              nextClaimAt: status.nextClaimAt,
              cooldownSeconds,
            },
          );
        }

        openingSource = "FREE_COOLDOWN";
        effectiveCost = 0;
      } else if (mode === "VOUCHER") {
        if (!params.voucherId || !UUID_REGEX.test(params.voucherId)) {
          throw new ValidationError("Identificador de cupón de pack inválido.");
        }

        const voucherRows = await tx
          .select()
          .from(schema.userPackVouchers)
          .where(eq(schema.userPackVouchers.id, params.voucherId))
          .for("update");

        const voucher = voucherRows[0];
        if (!voucher) {
          throw new NotFoundError("pack gratis pendiente no encontrado.");
        }
        if (voucher.userId !== params.userId) {
          throw new ForbiddenError("No puedes canjear un pack gratis de otro usuario.");
        }
        if (voucher.redeemedAt !== null) {
          throw new ConflictError("Este pack gratis ya ha sido canjeado.");
        }
        if (voucher.expiresAt && voucher.expiresAt.getTime() <= Date.now()) {
          throw new ConflictError("Este pack gratis ha expirado.");
        }
        if (!voucher.allowedPackCodes.includes(pack.code)) {
          throw new ValidationError(
            `Este pack gratis no puede canjearse por ${pack.name}.`,
          );
        }

        lockedVoucherId = voucher.id;
        openingSource =
          voucher.source === "WELCOME"
            ? "WELCOME_VOUCHER"
            : voucher.source === "BUNDLE_PURCHASE"
              ? "BUNDLE_VOUCHER"
              : "TWITCH_VOUCHER";
        effectiveCost = 0;
      }

      // 4. Load pack rarity weights and eligible card pool (5-min warm cache -> much faster opens)
      const { effectiveWeights, guaranteedMinRankOrder, poolCandidates } =
        await resolvePackRollContextTx(tx, pack);

      // 5. Load current legendary pity counter & owned card IDs for natural duplicate bias
      const [pityRows, ownedRows] = await Promise.all([
        tx
          .select({ pityLegendaryCounter: schema.userStats.pityLegendaryCounter })
          .from(schema.userStats)
          .where(eq(schema.userStats.userId, params.userId))
          .limit(1),
        tx
          .select({ cardId: schema.userInventory.cardId })
          .from(schema.userInventory)
          .where(
            and(
              eq(schema.userInventory.userId, params.userId),
              sql`${schema.userInventory.quantity} > 0`,
            ),
          ),
      ]);
      const currentPityCounter = pityRows[0]?.pityLegendaryCounter ?? 0;
      const ownedCardIds = new Set(ownedRows.map((r) => r.cardId));

      const { slots, weightsSnapshot, wasHardPityTriggered } = rollPackSlots({
        cardsCount: pack.cardsCount,
        guaranteedSlots: pack.guaranteedSlots,
        guaranteedMinRankOrder,
        effectiveWeights,
        poolCandidates,
        ownedCardIds,
        pityCounter: currentPityCounter,
      });

      const pulledLegendary = slots.some((s) => s.candidate.rarityCode === "LEGENDARY");
      const nextPityCounter = computeNextPityCounter(currentPityCounter, pulledLegendary);

      // 6. Atomic Gutocoins debit via ledger (skipped for 0-cost free cooldown or voucher packs)
      let walletTransactionId: string | null = null;
      let balanceAfter = wallet.balance;

      if (effectiveCost > 0) {
        const ledgerResult = await applyWalletLedgerEntryTx(tx, {
          userId: params.userId,
          amount: -effectiveCost,
          txType: "PACK_PURCHASE",
          reason: `Apertura de pack: ${pack.name}`,
          referenceType: "PACK",
          referenceId: pack.id,
          idempotencyKey: `pack-open:${params.idempotencyKey}`,
        });
        walletTransactionId = ledgerResult.transactionId;
        balanceAfter = ledgerResult.balanceAfter;
      }

      // 7. Persist immutable pack_openings header
      const openedRows = await tx
        .insert(schema.packOpenings)
        .values({
          userId: params.userId,
          packId: pack.id,
          idempotencyKey: params.idempotencyKey,
          costPaid: effectiveCost,
          walletTransactionId,
          source: openingSource,
          rarityWeightsSnapshot: weightsSnapshot,
        })
        .returning({
          id: schema.packOpenings.id,
          openedAt: schema.packOpenings.openedAt,
        });

      const opening = openedRows[0];
      if (!opening) {
        throw new Error("Failed to record pack opening");
      }

      if (lockedVoucherId) {
        await tx
          .update(schema.userPackVouchers)
          .set({
            redeemedAt: new Date(),
            redeemedOpeningId: opening.id,
          })
          .where(eq(schema.userPackVouchers.id, lockedVoucherId));
      }

      // 8. Lock & update user_inventory, inventory_movements, and pack_opening_items
      const distinctCardIds = Array.from(new Set(slots.map((s) => s.candidate.cardId))).sort();
      const existingInvRows = await tx
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
        })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, params.userId),
            inArray(schema.userInventory.cardId, distinctCardIds),
          ),
        )
        .for("update");

      const currentQtyMap = new Map<string, number>();
      for (const row of existingInvRows) {
        currentQtyMap.set(row.cardId, row.quantity);
      }

      const now = new Date();
      let xpGained = 0;
      const itemsDto: OpenedCardDto[] = [];
      const movementValues: Array<typeof schema.inventoryMovements.$inferInsert> = [];
      const openingItemValues: Array<typeof schema.packOpeningItems.$inferInsert> = [];
      const touchedFinalQty = new Map<string, number>();

      for (const slot of slots) {
        const prevQty = currentQtyMap.get(slot.candidate.cardId) ?? 0;
        const wasNewDiscovery = prevQty === 0;
        const nextQty = prevQty + 1;
        currentQtyMap.set(slot.candidate.cardId, nextQty);
        touchedFinalQty.set(slot.candidate.cardId, nextQty);

        xpGained += wasNewDiscovery ? slot.candidate.xpNewCard : slot.candidate.xpDuplicate;

        movementValues.push({
          userId: params.userId,
          cardId: slot.candidate.cardId,
          delta: 1,
          balanceAfter: nextQty,
          movementType: "PACK_OPEN",
          referenceType: "PACK_OPENING",
          referenceId: opening.id,
        });

        openingItemValues.push({
          packOpeningId: opening.id,
          slotIndex: slot.slotIndex,
          cardId: slot.candidate.cardId,
          rarityId: slot.candidate.rarityId,
          wasNewDiscovery,
          rolledBps: slot.rolledBps,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
        });

        itemsDto.push({
          slotIndex: slot.slotIndex,
          wasNewDiscovery,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
          newQuantity: nextQty,
          card: {
            id: slot.candidate.cardId,
            code: slot.candidate.code,
            name: slot.candidate.name,
            description: slot.candidate.description,
            categoryCode: slot.candidate.categoryCode,
            categoryName: slot.candidate.categoryName,
            subcategory: slot.candidate.subcategory,
            rarityCode: slot.candidate.rarityCode,
            rarityName: slot.candidate.rarityName,
            rarityColorHex: slot.candidate.rarityColorHex,
            frontImageUrl: slot.candidate.frontImageUrl,
            backImageUrl: slot.candidate.backImageUrl,
            season: slot.candidate.season,
          },
        });
      }

      // Batched DB writes inside the lock window (minimizes lock hold time under Twitch raid spikes)
      for (const [cardId, finalQty] of touchedFinalQty.entries()) {
        await tx
          .insert(schema.userInventory)
          .values({
            userId: params.userId,
            cardId,
            quantity: finalQty,
            lockedQuantity: 0,
            firstAcquiredAt: now,
            lastAcquiredAt: now,
          })
          .onConflictDoUpdate({
            target: [schema.userInventory.userId, schema.userInventory.cardId],
            set: {
              quantity: finalQty,
              lastAcquiredAt: now,
            },
          });
      }

      if (movementValues.length > 0) {
        await tx.insert(schema.inventoryMovements).values(movementValues);
      }

      if (openingItemValues.length > 0) {
        await tx.insert(schema.packOpeningItems).values(openingItemValues);
      }

      // 9. Update User XP & Level
      const userRows = await tx
        .select({ xp: schema.users.xp })
        .from(schema.users)
        .where(eq(schema.users.id, params.userId))
        .for("update");

      const nextXp = (userRows[0]?.xp ?? 0) + xpGained;
      const levelInfo = computeLevelFromXp(nextXp);

      await tx
        .update(schema.users)
        .set({ xp: nextXp, level: levelInfo.level })
        .where(eq(schema.users.id, params.userId));

      // 10. Recompute user_stats, persist updated pity counter, and evaluate automatic achievements
      const albumProgress = await refreshUserStatsTx(tx, params.userId);
      await tx
        .update(schema.userStats)
        .set({ pityLegendaryCounter: nextPityCounter })
        .where(eq(schema.userStats.userId, params.userId));
      await evaluateUserAchievementsTx(tx, params.userId);

      const pityStatus = computePityStatus(nextPityCounter);

      const openingResult: PackOpeningResultDto = {
        openingId: opening.id,
        replayed: false,
        source: openingSource,
        pack: {
          id: pack.id,
          code: pack.code,
          name: pack.name,
          packType: pack.packType as PackType,
        },
        costPaid: effectiveCost,
        balanceAfter,
        xpGained,
        newLevel: levelInfo.level,
        openedAt: opening.openedAt.toISOString(),
        albumProgress,
        pity: {
          ...pityStatus,
          wasHardPityTriggered,
        },
        items: itemsDto,
      };

      const legendaryItems = itemsDto.filter((it) => it.card.rarityCode === "LEGENDARY");
      if (legendaryItems.length > 0) {
        const collectorRows = await tx
          .select({
            username: schema.users.username,
            displayName: schema.users.displayName,
            avatarUrl: schema.users.avatarUrl,
          })
          .from(schema.users)
          .where(eq(schema.users.id, params.userId))
          .limit(1);
        const collector = collectorRows[0];
        if (collector) {
          for (const leg of legendaryItems) {
            void notifyDiscordLegendaryPull({
              collectorDisplayName: collector.displayName,
              collectorUsername: collector.username,
              collectorAvatarUrl: collector.avatarUrl,
              packName: pack.name,
              cardName: leg.card.name,
              cardCategory: leg.card.categoryName,
              cardImageUrl: leg.card.frontImageUrl,
              wasNewDiscovery: leg.wasNewDiscovery,
            });
          }
        }
      }

      return openingResult;
    });
  }

  async buyPackBundleAtomically(params: {
    userId: string;
    packId: string;
    quantity: PackBundleQuantity;
    idempotencyKey: string;
  }): Promise<
    PackOpeningResultDto & {
      bundle: {
        quantity: PackBundleQuantity;
        discountPct: number;
        savings: number;
      };
    }
  > {
    const db = getDb();
    const openingIdemKey = `bundle:${params.userId}:${params.idempotencyKey}`;

    return db.transaction(async (tx) => {
      // 1. Lock wallet row first to serialize concurrent bundle purchases
      const walletRows = await tx
        .select({ balance: schema.walletAccounts.balance })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, params.userId))
        .for("update");

      const wallet = walletRows[0];
      if (!wallet) {
        throw new NotFoundError("Cuenta de GutoCredits no encontrada.");
      }

      const packWhere = UUID_REGEX.test(params.packId)
        ? eq(schema.packs.id, params.packId)
        : eq(schema.packs.code, params.packId.trim().toUpperCase());

      const packRows = await tx
        .select()
        .from(schema.packs)
        .where(and(packWhere, isNull(schema.packs.deletedAt)))
        .limit(1);

      const pack = packRows[0];
      if (!pack) {
        throw new NotFoundError("Pack no encontrado.");
      }

      assertPackAvailable(pack);
      const pricing = computePackBundlePricing(pack.costGutocoins, params.quantity);

      // 2. Idempotent replay check on pack_openings
      const existingOpening = await tx
        .select({
          id: schema.packOpenings.id,
          packId: schema.packOpenings.packId,
          costPaid: schema.packOpenings.costPaid,
          source: schema.packOpenings.source,
          openedAt: schema.packOpenings.openedAt,
        })
        .from(schema.packOpenings)
        .where(
          and(
            eq(schema.packOpenings.userId, params.userId),
            eq(schema.packOpenings.idempotencyKey, openingIdemKey),
          ),
        )
        .limit(1);

      if (existingOpening[0]) {
        const existing = existingOpening[0];
        const [itemRows, userRows] = await Promise.all([
          tx
            .select({
              slotIndex: schema.packOpeningItems.slotIndex,
              wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
              wasGuaranteedSlot: schema.packOpeningItems.wasGuaranteedSlot,
              cardId: schema.cards.id,
              cardCode: schema.cards.code,
              cardName: schema.cards.name,
              cardDescription: schema.cards.description,
              subcategory: schema.cards.subcategory,
              frontImageUrl: schema.cards.frontImageUrl,
              backImageUrl: schema.cards.backImageUrl,
              season: schema.cards.season,
              categoryCode: schema.cardCategories.code,
              categoryName: schema.cardCategories.name,
              rarityCode: schema.rarities.code,
              rarityName: schema.rarities.name,
              rarityColorHex: schema.rarities.colorHex,
              currentQuantity: schema.userInventory.quantity,
            })
            .from(schema.packOpeningItems)
            .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
            .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
            .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
            .leftJoin(
              schema.userInventory,
              and(
                eq(schema.userInventory.userId, params.userId),
                eq(schema.userInventory.cardId, schema.cards.id),
              ),
            )
            .where(eq(schema.packOpeningItems.packOpeningId, existing.id))
            .orderBy(asc(schema.packOpeningItems.slotIndex)),
          tx
            .select({ level: schema.users.level })
            .from(schema.users)
            .where(eq(schema.users.id, params.userId))
            .limit(1),
        ]);

        return {
          openingId: existing.id,
          replayed: true,
          source: existing.source,
          pack: {
            id: pack.id,
            code: pack.code,
            name: `${pack.name} · Lote x${pricing.quantity} (${itemRows.length} cartas)`,
            packType: pack.packType as PackType,
          },
          costPaid: existing.costPaid,
          balanceAfter: wallet.balance,
          xpGained: 0,
          newLevel: userRows[0]?.level ?? 1,
          openedAt: existing.openedAt.toISOString(),
          items: itemRows.map((row) => ({
            slotIndex: row.slotIndex,
            wasNewDiscovery: row.wasNewDiscovery,
            wasGuaranteedSlot: row.wasGuaranteedSlot,
            newQuantity: row.currentQuantity ?? 1,
            card: {
              id: row.cardId,
              code: row.cardCode,
              name: row.cardName,
              description: row.cardDescription,
              categoryCode: row.categoryCode as CardCategoryCode,
              categoryName: row.categoryName,
              subcategory: row.subcategory,
              rarityCode: row.rarityCode as RarityCode,
              rarityName: row.rarityName,
              rarityColorHex: row.rarityColorHex,
              frontImageUrl: row.frontImageUrl,
              backImageUrl: row.backImageUrl,
              season: row.season,
            },
          })),
          bundle: {
            quantity: pricing.quantity,
            discountPct: pricing.discountPct,
            savings: pricing.savings,
          },
        };
      }

      // 3. Load rarity weights and eligible card pool ONCE for all packs in the bundle
      const [rarityRows, customWeights, poolRows] = await Promise.all([
        tx
          .select()
          .from(schema.rarities)
          .where(eq(schema.rarities.isActive, true))
          .orderBy(asc(schema.rarities.rankOrder)),
        tx
          .select()
          .from(schema.packRarityWeights)
          .where(eq(schema.packRarityWeights.packId, pack.id)),
        tx
          .select()
          .from(schema.packCardPools)
          .where(eq(schema.packCardPools.packId, pack.id)),
      ]);

      const customWeightMap = new Map(customWeights.map((w) => [w.rarityId, w.weightBps]));
      const effectiveWeights: RarityWeightEntry[] = rarityRows.map((r) => ({
        rarityId: r.id,
        code: r.code as RarityCode,
        rankOrder: r.rankOrder,
        weightBps: pack.useGlobalRarityWeights
          ? r.defaultWeightBps
          : (customWeightMap.get(r.id) ?? 0),
      }));

      const guaranteedMinRarity = pack.guaranteedMinRarityId
        ? rarityRows.find((r) => r.id === pack.guaranteedMinRarityId) ?? null
        : null;

      const collectionIds = poolRows
        .map((p) => p.collectionId)
        .filter((id): id is string => id !== null);
      const categoryIds = poolRows
        .map((p) => p.categoryId)
        .filter((id): id is string => id !== null);
      const explicitCardIds = poolRows
        .map((p) => p.cardId)
        .filter((id): id is string => id !== null);

      const poolCardFilters: SQL[] = [];
      if (explicitCardIds.length > 0) {
        poolCardFilters.push(inArray(schema.cards.id, explicitCardIds));
      }
      if (categoryIds.length > 0) {
        poolCardFilters.push(inArray(schema.cards.categoryId, categoryIds));
      }
      if (collectionIds.length > 0) {
        poolCardFilters.push(
          sql`EXISTS (
            SELECT 1 FROM ${schema.collectionCards}
            WHERE ${schema.collectionCards.cardId} = ${schema.cards.id}
              AND ${inArray(schema.collectionCards.collectionId, collectionIds)}
          )`,
        );
      }

      const poolWhereFilter =
        poolRows.length > 0 && poolCardFilters.length > 0 ? or(...poolCardFilters) : undefined;

      const allActiveCards = await tx
        .select({
          cardId: schema.cards.id,
          code: schema.cards.code,
          name: schema.cards.name,
          description: schema.cards.description,
          subcategory: schema.cards.subcategory,
          frontImageUrl: schema.cards.frontImageUrl,
          backImageUrl: schema.cards.backImageUrl,
          season: schema.cards.season,
          categoryId: schema.cardCategories.id,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
          categoryIcon: schema.cardCategories.icon,
          rarityId: schema.rarities.id,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityRankOrder: schema.rarities.rankOrder,
          rarityColorHex: schema.rarities.colorHex,
          rarityEffectStyle: schema.rarities.effectStyle,
          xpNewCard: schema.rarities.xpNewCard,
          xpDuplicate: schema.rarities.xpDuplicate,
        })
        .from(schema.cards)
        .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.cardCategories.isActive, true),
            eq(schema.rarities.isActive, true),
            ...(poolWhereFilter ? [poolWhereFilter] : []),
          ),
        );

      const collectionMembership =
        collectionIds.length > 0
          ? await tx
              .select({
                cardId: schema.collectionCards.cardId,
                collectionId: schema.collectionCards.collectionId,
              })
              .from(schema.collectionCards)
              .where(inArray(schema.collectionCards.collectionId, collectionIds))
          : [];

      const cardCollectionsMap = new Map<string, Set<string>>();
      for (const rel of collectionMembership) {
        const set = cardCollectionsMap.get(rel.cardId) ?? new Set<string>();
        set.add(rel.collectionId);
        cardCollectionsMap.set(rel.cardId, set);
      }

      const candidateMap = new Map<string, PoolCardCandidate>();
      for (const row of allActiveCards) {
        let matchedMultiplier = 0;
        if (poolRows.length === 0) {
          matchedMultiplier = 100;
        } else {
          for (const rule of poolRows) {
            const matchCollection =
              !rule.collectionId ||
              (cardCollectionsMap.get(row.cardId)?.has(rule.collectionId) ?? false);
            const matchCategory = !rule.categoryId || row.categoryId === rule.categoryId;
            const matchCard = !rule.cardId || row.cardId === rule.cardId;
            if (matchCollection && matchCategory && matchCard) {
              matchedMultiplier = Math.max(matchedMultiplier, rule.weightMultiplier);
            }
          }
        }
        if (
          matchedMultiplier > 0 &&
          (explicitCardIds.length > 0 ||
            categoryIds.length > 0 ||
            collectionIds.length > 0 ||
            poolRows.length === 0)
        ) {
          candidateMap.set(row.cardId, {
            cardId: row.cardId,
            code: row.code,
            name: row.name,
            description: row.description,
            categoryCode: row.categoryCode as CardCategoryCode,
            categoryName: row.categoryName,
            categoryIcon: row.categoryIcon,
            subcategory: row.subcategory,
            rarityId: row.rarityId,
            rarityCode: row.rarityCode as RarityCode,
            rarityName: row.rarityName,
            rarityRankOrder: row.rarityRankOrder,
            rarityColorHex: row.rarityColorHex,
            rarityEffectStyle: row.rarityEffectStyle,
            frontImageUrl: row.frontImageUrl,
            backImageUrl: row.backImageUrl,
            season: row.season,
            xpNewCard: row.xpNewCard,
            xpDuplicate: row.xpDuplicate,
            weightMultiplier: matchedMultiplier,
          });
        }
      }

      const poolCandidates = Array.from(candidateMap.values());

      // 4. Roll all packs in the bundle sequentially so Pity advances accurately per pack
      const pityRows = await tx
        .select({ pityLegendaryCounter: schema.userStats.pityLegendaryCounter })
        .from(schema.userStats)
        .where(eq(schema.userStats.userId, params.userId))
        .limit(1);

      let runningPityCounter = pityRows[0]?.pityLegendaryCounter ?? 0;
      let anyHardPityTriggered = false;
      let lastWeightsSnapshot: Array<{ code: RarityCode; weightBps: number }> = [];
      const allSlots: Array<{
        slotIndex: number;
        candidate: PoolCardCandidate;
        rolledBps: number;
        wasGuaranteedSlot: boolean;
      }> = [];

      const ownedBundleRows = await tx
        .select({ cardId: schema.userInventory.cardId })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, params.userId),
            sql`${schema.userInventory.quantity} > 0`,
          ),
        );
      const ownedBundleCardIds = new Set(ownedBundleRows.map((r) => r.cardId));

      let globalSlotIdx = 0;
      for (let packIdx = 0; packIdx < pricing.quantity; packIdx += 1) {
        const rolled = rollPackSlots({
          cardsCount: pack.cardsCount,
          guaranteedSlots: pack.guaranteedSlots,
          guaranteedMinRankOrder: guaranteedMinRarity?.rankOrder ?? null,
          effectiveWeights,
          poolCandidates,
          ownedCardIds: ownedBundleCardIds,
          pityCounter: runningPityCounter,
        });
        lastWeightsSnapshot = rolled.weightsSnapshot;
        if (rolled.wasHardPityTriggered) anyHardPityTriggered = true;

        const pulledLegendary = rolled.slots.some((s) => s.candidate.rarityCode === "LEGENDARY");
        runningPityCounter = computeNextPityCounter(runningPityCounter, pulledLegendary);

        for (const slot of rolled.slots) {
          ownedBundleCardIds.add(slot.candidate.cardId);
          globalSlotIdx += 1;
          allSlots.push({
            slotIndex: globalSlotIdx,
            candidate: slot.candidate,
            rolledBps: slot.rolledBps,
            wasGuaranteedSlot: slot.wasGuaranteedSlot,
          });
        }
      }

      // 5. Debit discounted total via immutable wallet ledger
      const debitResult = await applyWalletLedgerEntryTx(tx, {
        userId: params.userId,
        amount: -pricing.finalTotal,
        txType: "PACK_PURCHASE",
        reason: `Lote x${pricing.quantity} (-${pricing.discountPct}%) — ${pack.name} (${allSlots.length} cartas)`,
        referenceType: "PACK_BUNDLE",
        referenceId: pack.id,
        idempotencyKey: openingIdemKey,
      });

      // 6. Persist pack_openings header
      const openedRows = await tx
        .insert(schema.packOpenings)
        .values({
          userId: params.userId,
          packId: pack.id,
          idempotencyKey: openingIdemKey,
          costPaid: pricing.finalTotal,
          walletTransactionId: debitResult.transactionId,
          source: "BUNDLE_VOUCHER",
          rarityWeightsSnapshot: lastWeightsSnapshot,
        })
        .returning({
          id: schema.packOpenings.id,
          openedAt: schema.packOpenings.openedAt,
        });

      const opening = openedRows[0];
      if (!opening) {
        throw new Error("Failed to record bundle pack opening");
      }

      // 7. Lock & update user_inventory, inventory_movements, and pack_opening_items in batch
      const distinctCardIds = Array.from(new Set(allSlots.map((s) => s.candidate.cardId))).sort();
      const existingInvRows = await tx
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
        })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, params.userId),
            inArray(schema.userInventory.cardId, distinctCardIds),
          ),
        )
        .for("update");

      const currentQtyMap = new Map<string, number>();
      for (const row of existingInvRows) {
        currentQtyMap.set(row.cardId, row.quantity);
      }

      const now = new Date();
      let xpGained = 0;
      const itemsDto: OpenedCardDto[] = [];
      const movementValues: Array<typeof schema.inventoryMovements.$inferInsert> = [];
      const openingItemValues: Array<typeof schema.packOpeningItems.$inferInsert> = [];
      const touchedFinalQty = new Map<string, number>();

      for (const slot of allSlots) {
        const prevQty = currentQtyMap.get(slot.candidate.cardId) ?? 0;
        const wasNewDiscovery = prevQty === 0;
        const nextQty = prevQty + 1;
        currentQtyMap.set(slot.candidate.cardId, nextQty);
        touchedFinalQty.set(slot.candidate.cardId, nextQty);

        xpGained += wasNewDiscovery ? slot.candidate.xpNewCard : slot.candidate.xpDuplicate;

        movementValues.push({
          userId: params.userId,
          cardId: slot.candidate.cardId,
          delta: 1,
          balanceAfter: nextQty,
          movementType: "PACK_OPEN",
          referenceType: "PACK_OPENING",
          referenceId: opening.id,
        });

        openingItemValues.push({
          packOpeningId: opening.id,
          slotIndex: slot.slotIndex,
          cardId: slot.candidate.cardId,
          rarityId: slot.candidate.rarityId,
          wasNewDiscovery,
          rolledBps: slot.rolledBps,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
        });

        itemsDto.push({
          slotIndex: slot.slotIndex,
          wasNewDiscovery,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
          newQuantity: nextQty,
          card: {
            id: slot.candidate.cardId,
            code: slot.candidate.code,
            name: slot.candidate.name,
            description: slot.candidate.description,
            categoryCode: slot.candidate.categoryCode,
            categoryName: slot.candidate.categoryName,
            subcategory: slot.candidate.subcategory,
            rarityCode: slot.candidate.rarityCode,
            rarityName: slot.candidate.rarityName,
            rarityColorHex: slot.candidate.rarityColorHex,
            frontImageUrl: slot.candidate.frontImageUrl,
            backImageUrl: slot.candidate.backImageUrl,
            season: slot.candidate.season,
          },
        });
      }

      for (const [cardId, finalQty] of touchedFinalQty.entries()) {
        await tx
          .insert(schema.userInventory)
          .values({
            userId: params.userId,
            cardId,
            quantity: finalQty,
            lockedQuantity: 0,
            firstAcquiredAt: now,
            lastAcquiredAt: now,
          })
          .onConflictDoUpdate({
            target: [schema.userInventory.userId, schema.userInventory.cardId],
            set: {
              quantity: finalQty,
              lastAcquiredAt: now,
            },
          });
      }

      if (movementValues.length > 0) {
        await tx.insert(schema.inventoryMovements).values(movementValues);
      }
      if (openingItemValues.length > 0) {
        await tx.insert(schema.packOpeningItems).values(openingItemValues);
      }

      // 8. Update XP, Level, Stats, Pity & Achievements
      const userRows = await tx
        .select({ xp: schema.users.xp })
        .from(schema.users)
        .where(eq(schema.users.id, params.userId))
        .for("update");

      const nextXp = (userRows[0]?.xp ?? 0) + xpGained;
      const levelInfo = computeLevelFromXp(nextXp);

      await tx
        .update(schema.users)
        .set({ xp: nextXp, level: levelInfo.level })
        .where(eq(schema.users.id, params.userId));

      const albumProgress = await refreshUserStatsTx(tx, params.userId);
      await tx
        .update(schema.userStats)
        .set({ pityLegendaryCounter: runningPityCounter })
        .where(eq(schema.userStats.userId, params.userId));
      await evaluateUserAchievementsTx(tx, params.userId);

      const pityStatus = computePityStatus(runningPityCounter);

      // Notify Discord for up to 3 Legendaries pulled in the bundle
      const legendaryItems = itemsDto.filter((it) => it.card.rarityCode === "LEGENDARY").slice(0, 3);
      if (legendaryItems.length > 0) {
        const collectorRows = await tx
          .select({
            username: schema.users.username,
            displayName: schema.users.displayName,
            avatarUrl: schema.users.avatarUrl,
          })
          .from(schema.users)
          .where(eq(schema.users.id, params.userId))
          .limit(1);
        const collector = collectorRows[0];
        if (collector) {
          for (const leg of legendaryItems) {
            void notifyDiscordLegendaryPull({
              collectorDisplayName: collector.displayName,
              collectorUsername: collector.username,
              collectorAvatarUrl: collector.avatarUrl,
              packName: `${pack.name} (Lote x${pricing.quantity})`,
              cardName: leg.card.name,
              cardCategory: leg.card.categoryName,
              cardImageUrl: leg.card.frontImageUrl,
              wasNewDiscovery: leg.wasNewDiscovery,
            });
          }
        }
      }

      return {
        openingId: opening.id,
        replayed: false,
        source: "BUNDLE_VOUCHER",
        pack: {
          id: pack.id,
          code: pack.code,
          name: `${pack.name} · Lote x${pricing.quantity} (${itemsDto.length} cartas)`,
          packType: pack.packType as PackType,
        },
        costPaid: pricing.finalTotal,
        balanceAfter: debitResult.balanceAfter,
        xpGained,
        newLevel: levelInfo.level,
        openedAt: opening.openedAt.toISOString(),
        albumProgress,
        pity: {
          ...pityStatus,
          wasHardPityTriggered: anyHardPityTriggered,
        },
        items: itemsDto,
        bundle: {
          quantity: pricing.quantity,
          discountPct: pricing.discountPct,
          savings: pricing.savings,
        },
      };
    });
  }

  async sellPackVoucherAtomically(params: {
    userId: string;
    voucherId: string;
    packCode?: string;
  }): Promise<{
    voucherId: string;
    coinsEarned: number;
    balanceAfter: number;
    label: string;
  }> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const voucherRows = await tx
        .select()
        .from(schema.userPackVouchers)
        .where(
          and(
            eq(schema.userPackVouchers.id, params.voucherId),
            eq(schema.userPackVouchers.userId, params.userId),
          ),
        )
        .for("update");

      const voucher = voucherRows[0];
      if (!voucher) {
        throw new NotFoundError("Pack no encontrado en tu inventario de vales.");
      }
      if (voucher.redeemedAt !== null) {
        throw new ConflictError("Este pack ya fue abierto o vendido.");
      }
      if (voucher.expiresAt && voucher.expiresAt.getTime() <= Date.now()) {
        throw new ConflictError("Este vale de pack ha expirado.");
      }

      if (params.packCode && !voucher.allowedPackCodes.includes(params.packCode)) {
        throw new ConflictError("El pack seleccionado no es elegible para este vale.");
      }

      const activePacks = await tx
        .select({
          code: schema.packs.code,
          costGutocoins: schema.packs.costGutocoins,
          cardsCount: schema.packs.cardsCount,
          guaranteedSlots: schema.packs.guaranteedSlots,
        })
        .from(schema.packs)
        .where(isNull(schema.packs.deletedAt));

      const packMetaMap = new Map(
        activePacks.map((p) => [
          p.code,
          {
            costGutocoins: p.costGutocoins,
            cardsCount: p.cardsCount,
            guaranteedSlots: p.guaranteedSlots,
          },
        ]),
      );
      const targetCodes = params.packCode ? [params.packCode] : voucher.allowedPackCodes;
      const sellCoins = computePackVoucherSellValue(targetCodes, packMetaMap);

      const creditResult = await applyWalletLedgerEntryTx(tx, {
        userId: params.userId,
        amount: sellCoins,
        txType: "PACK_SELL",
        reason: `Venta de pack sin abrir: ${voucher.label} (+${sellCoins} GC)`,
        referenceType: "USER_PACK_VOUCHER",
        referenceId: voucher.id,
        idempotencyKey: `voucher-sell:${voucher.id}`,
      });

      await tx
        .update(schema.userPackVouchers)
        .set({ redeemedAt: new Date() })
        .where(eq(schema.userPackVouchers.id, voucher.id));

      return {
        voucherId: voucher.id,
        coinsEarned: sellCoins,
        balanceAfter: creditResult.balanceAfter,
        label: voucher.label,
      };
    });
  }

  async sellVoucherStackAtomically(params: {
    userId: string;
    voucherIds: string[];
  }): Promise<{
    soldVoucherIds: string[];
    soldCount: number;
    coinsEarned: number;
    balanceAfter: number;
  }> {
    const db = getDb();
    const uniqueIds = Array.from(new Set(params.voucherIds)).slice(0, 50);

    return db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(schema.userPackVouchers)
        .where(
          and(
            eq(schema.userPackVouchers.userId, params.userId),
            inArray(schema.userPackVouchers.id, uniqueIds),
          ),
        )
        .for("update");

      const valid = locked.filter(
        (v) => v.redeemedAt === null && (!v.expiresAt || v.expiresAt.getTime() > Date.now()),
      );

      if (valid.length === 0) {
        throw new ConflictError("No hay packs disponibles válidos para vender.");
      }

      const activePacks = await tx
        .select({
          code: schema.packs.code,
          costGutocoins: schema.packs.costGutocoins,
          cardsCount: schema.packs.cardsCount,
          guaranteedSlots: schema.packs.guaranteedSlots,
        })
        .from(schema.packs)
        .where(isNull(schema.packs.deletedAt));
      const packMetaMap = new Map(
        activePacks.map((p) => [
          p.code,
          {
            costGutocoins: p.costGutocoins,
            cardsCount: p.cardsCount,
            guaranteedSlots: p.guaranteedSlots,
          },
        ]),
      );

      let totalCoins = 0;
      for (const v of valid) {
        totalCoins += computePackVoucherSellValue(v.allowedPackCodes, packMetaMap);
      }

      const soldIds = valid.map((v) => v.id);
      const batchHash = soldIds.slice(0, 4).join(",");
      const creditResult = await applyWalletLedgerEntryTx(tx, {
        userId: params.userId,
        amount: totalCoins,
        txType: "PACK_SELL",
        reason: `Venta múltiple de ${valid.length} packs sin abrir (+${totalCoins} GC)`,
        referenceType: "USER_PACK_VOUCHER_BULK",
        referenceId: valid[0]!.id,
        idempotencyKey: `voucher-sell-bulk:${params.userId}:${batchHash}:${valid.length}`,
      });

      await tx
        .update(schema.userPackVouchers)
        .set({ redeemedAt: new Date() })
        .where(inArray(schema.userPackVouchers.id, soldIds));

      return {
        soldVoucherIds: soldIds,
        soldCount: valid.length,
        coinsEarned: totalCoins,
        balanceAfter: creditResult.balanceAfter,
      };
    });
  }

  async redeemVoucherStackAtomically(params: {
    userId: string;
    voucherIds: string[];
    packCode: string;
    idempotencyKey: string;
  }): Promise<PackOpeningResultDto & { redeemedVoucherIds: string[] }> {
    const db = getDb();
    const uniqueVoucherIds = Array.from(new Set(params.voucherIds)).slice(0, 20);
    const openingIdemKey = `voucher-bulk:${params.userId}:${params.idempotencyKey}`;

    return db.transaction(async (tx) => {
      const walletRows = await tx
        .select({ balance: schema.walletAccounts.balance })
        .from(schema.walletAccounts)
        .where(eq(schema.walletAccounts.userId, params.userId))
        .for("update");
      const walletBalance = walletRows[0]?.balance ?? 0;

      // Enforce minimum 30-min Twitch watch-time on bulk web voucher openings as well
      await assertUserWatchTimeUnlockedTx(tx, params.userId);

      const packRows = await tx
        .select()
        .from(schema.packs)
        .where(and(eq(schema.packs.code, params.packCode.trim().toUpperCase()), isNull(schema.packs.deletedAt)))
        .limit(1);
      const pack = packRows[0];
      if (!pack) {
        throw new NotFoundError("Pack no encontrado.");
      }
      assertPackAvailable(pack);

      const lockedVouchers = await tx
        .select()
        .from(schema.userPackVouchers)
        .where(
          and(
            eq(schema.userPackVouchers.userId, params.userId),
            inArray(schema.userPackVouchers.id, uniqueVoucherIds),
          ),
        )
        .for("update");

      const validVouchers = lockedVouchers.filter(
        (v) =>
          v.redeemedAt === null &&
          (!v.expiresAt || v.expiresAt.getTime() > Date.now()) &&
          v.allowedPackCodes.includes(pack.code),
      );

      if (validVouchers.length === 0) {
        throw new ConflictError("No hay vales disponibles válidos para abrir este pack.");
      }

      const [rarityRows, customWeights, poolRows] = await Promise.all([
        tx
          .select()
          .from(schema.rarities)
          .where(eq(schema.rarities.isActive, true))
          .orderBy(asc(schema.rarities.rankOrder)),
        tx
          .select()
          .from(schema.packRarityWeights)
          .where(eq(schema.packRarityWeights.packId, pack.id)),
        tx
          .select()
          .from(schema.packCardPools)
          .where(eq(schema.packCardPools.packId, pack.id)),
      ]);

      const customWeightMap = new Map(customWeights.map((w) => [w.rarityId, w.weightBps]));
      const effectiveWeights: RarityWeightEntry[] = rarityRows.map((r) => ({
        rarityId: r.id,
        code: r.code as RarityCode,
        rankOrder: r.rankOrder,
        weightBps: pack.useGlobalRarityWeights
          ? r.defaultWeightBps
          : (customWeightMap.get(r.id) ?? 0),
      }));

      const guaranteedMinRarity = pack.guaranteedMinRarityId
        ? rarityRows.find((r) => r.id === pack.guaranteedMinRarityId) ?? null
        : null;

      const collectionIds = poolRows
        .map((p) => p.collectionId)
        .filter((id): id is string => id !== null);
      const categoryIds = poolRows
        .map((p) => p.categoryId)
        .filter((id): id is string => id !== null);
      const explicitCardIds = poolRows
        .map((p) => p.cardId)
        .filter((id): id is string => id !== null);

      const poolCardFilters: SQL[] = [];
      if (explicitCardIds.length > 0) poolCardFilters.push(inArray(schema.cards.id, explicitCardIds));
      if (categoryIds.length > 0) poolCardFilters.push(inArray(schema.cards.categoryId, categoryIds));
      if (collectionIds.length > 0) {
        poolCardFilters.push(
          sql`EXISTS (
            SELECT 1 FROM ${schema.collectionCards}
            WHERE ${schema.collectionCards.cardId} = ${schema.cards.id}
              AND ${inArray(schema.collectionCards.collectionId, collectionIds)}
          )`,
        );
      }

      const poolWhereFilter =
        poolRows.length > 0 && poolCardFilters.length > 0 ? or(...poolCardFilters) : undefined;

      const allActiveCards = await tx
        .select({
          cardId: schema.cards.id,
          code: schema.cards.code,
          name: schema.cards.name,
          description: schema.cards.description,
          subcategory: schema.cards.subcategory,
          frontImageUrl: schema.cards.frontImageUrl,
          backImageUrl: schema.cards.backImageUrl,
          season: schema.cards.season,
          categoryId: schema.cardCategories.id,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
          categoryIcon: schema.cardCategories.icon,
          rarityId: schema.rarities.id,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityRankOrder: schema.rarities.rankOrder,
          rarityColorHex: schema.rarities.colorHex,
          rarityEffectStyle: schema.rarities.effectStyle,
          xpNewCard: schema.rarities.xpNewCard,
          xpDuplicate: schema.rarities.xpDuplicate,
        })
        .from(schema.cards)
        .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.cardCategories.isActive, true),
            eq(schema.rarities.isActive, true),
            ...(poolWhereFilter ? [poolWhereFilter] : []),
          ),
        );

      const poolCandidates: PoolCardCandidate[] = allActiveCards.map((row) => ({
        cardId: row.cardId,
        code: row.code,
        name: row.name,
        description: row.description,
        categoryCode: row.categoryCode as CardCategoryCode,
        categoryName: row.categoryName,
        categoryIcon: row.categoryIcon,
        subcategory: row.subcategory,
        rarityId: row.rarityId,
        rarityCode: row.rarityCode as RarityCode,
        rarityName: row.rarityName,
        rarityRankOrder: row.rarityRankOrder,
        rarityColorHex: row.rarityColorHex,
        rarityEffectStyle: row.rarityEffectStyle,
        frontImageUrl: row.frontImageUrl,
        backImageUrl: row.backImageUrl,
        season: row.season,
        xpNewCard: row.xpNewCard,
        xpDuplicate: row.xpDuplicate,
        weightMultiplier: 100,
      }));

      const pityRows = await tx
        .select({ pityLegendaryCounter: schema.userStats.pityLegendaryCounter })
        .from(schema.userStats)
        .where(eq(schema.userStats.userId, params.userId))
        .limit(1);

      let runningPityCounter = pityRows[0]?.pityLegendaryCounter ?? 0;
      let anyHardPityTriggered = false;
      let lastWeightsSnapshot: Array<{ code: RarityCode; weightBps: number }> = [];
      const allSlots: Array<{
        slotIndex: number;
        candidate: PoolCardCandidate;
        rolledBps: number;
        wasGuaranteedSlot: boolean;
      }> = [];

      const ownedVoucherRows = await tx
        .select({ cardId: schema.userInventory.cardId })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, params.userId),
            sql`${schema.userInventory.quantity} > 0`,
          ),
        );
      const ownedVoucherCardIds = new Set(ownedVoucherRows.map((r) => r.cardId));

      let globalSlotIdx = 0;
      for (let i = 0; i < validVouchers.length; i += 1) {
        const rolled = rollPackSlots({
          cardsCount: pack.cardsCount,
          guaranteedSlots: pack.guaranteedSlots,
          guaranteedMinRankOrder: guaranteedMinRarity?.rankOrder ?? null,
          effectiveWeights,
          poolCandidates,
          ownedCardIds: ownedVoucherCardIds,
          pityCounter: runningPityCounter,
        });
        lastWeightsSnapshot = rolled.weightsSnapshot;
        if (rolled.wasHardPityTriggered) anyHardPityTriggered = true;
        const pulledLegendary = rolled.slots.some((s) => s.candidate.rarityCode === "LEGENDARY");
        runningPityCounter = computeNextPityCounter(runningPityCounter, pulledLegendary);
        for (const slot of rolled.slots) {
          ownedVoucherCardIds.add(slot.candidate.cardId);
          globalSlotIdx += 1;
          allSlots.push({
            slotIndex: globalSlotIdx,
            candidate: slot.candidate,
            rolledBps: slot.rolledBps,
            wasGuaranteedSlot: slot.wasGuaranteedSlot,
          });
        }
      }

      const openedRows = await tx
        .insert(schema.packOpenings)
        .values({
          userId: params.userId,
          packId: pack.id,
          idempotencyKey: openingIdemKey,
          costPaid: 0,
          walletTransactionId: null,
          source: "BUNDLE_VOUCHER",
          rarityWeightsSnapshot: lastWeightsSnapshot,
        })
        .returning({ id: schema.packOpenings.id, openedAt: schema.packOpenings.openedAt });

      const opening = openedRows[0];
      if (!opening) throw new Error("Failed to record bulk voucher opening");

      const redeemedIds = validVouchers.map((v) => v.id);
      await tx
        .update(schema.userPackVouchers)
        .set({ redeemedAt: new Date(), redeemedOpeningId: opening.id })
        .where(inArray(schema.userPackVouchers.id, redeemedIds));

      const distinctCardIds = Array.from(new Set(allSlots.map((s) => s.candidate.cardId))).sort();
      const existingInvRows = await tx
        .select({ cardId: schema.userInventory.cardId, quantity: schema.userInventory.quantity })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, params.userId),
            inArray(schema.userInventory.cardId, distinctCardIds),
          ),
        )
        .for("update");

      const currentQtyMap = new Map(existingInvRows.map((r) => [r.cardId, r.quantity]));
      const now = new Date();
      let xpGained = 0;
      const itemsDto: OpenedCardDto[] = [];
      const movementValues: Array<typeof schema.inventoryMovements.$inferInsert> = [];
      const openingItemValues: Array<typeof schema.packOpeningItems.$inferInsert> = [];
      const touchedFinalQty = new Map<string, number>();

      for (const slot of allSlots) {
        const prevQty = currentQtyMap.get(slot.candidate.cardId) ?? 0;
        const wasNewDiscovery = prevQty === 0;
        const nextQty = prevQty + 1;
        currentQtyMap.set(slot.candidate.cardId, nextQty);
        touchedFinalQty.set(slot.candidate.cardId, nextQty);
        xpGained += wasNewDiscovery ? slot.candidate.xpNewCard : slot.candidate.xpDuplicate;

        movementValues.push({
          userId: params.userId,
          cardId: slot.candidate.cardId,
          delta: 1,
          balanceAfter: nextQty,
          movementType: "PACK_OPEN",
          referenceType: "PACK_OPENING",
          referenceId: opening.id,
        });

        openingItemValues.push({
          packOpeningId: opening.id,
          slotIndex: slot.slotIndex,
          cardId: slot.candidate.cardId,
          rarityId: slot.candidate.rarityId,
          wasNewDiscovery,
          rolledBps: slot.rolledBps,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
        });

        itemsDto.push({
          slotIndex: slot.slotIndex,
          wasNewDiscovery,
          wasGuaranteedSlot: slot.wasGuaranteedSlot,
          newQuantity: nextQty,
          card: {
            id: slot.candidate.cardId,
            code: slot.candidate.code,
            name: slot.candidate.name,
            description: slot.candidate.description,
            categoryCode: slot.candidate.categoryCode,
            categoryName: slot.candidate.categoryName,
            subcategory: slot.candidate.subcategory,
            rarityCode: slot.candidate.rarityCode,
            rarityName: slot.candidate.rarityName,
            rarityColorHex: slot.candidate.rarityColorHex,
            frontImageUrl: slot.candidate.frontImageUrl,
            backImageUrl: slot.candidate.backImageUrl,
            season: slot.candidate.season,
          },
        });
      }

      for (const [cardId, finalQty] of touchedFinalQty.entries()) {
        await tx
          .insert(schema.userInventory)
          .values({
            userId: params.userId,
            cardId,
            quantity: finalQty,
            lockedQuantity: 0,
            firstAcquiredAt: now,
            lastAcquiredAt: now,
          })
          .onConflictDoUpdate({
            target: [schema.userInventory.userId, schema.userInventory.cardId],
            set: { quantity: finalQty, lastAcquiredAt: now },
          });
      }

      if (movementValues.length > 0) await tx.insert(schema.inventoryMovements).values(movementValues);
      if (openingItemValues.length > 0) await tx.insert(schema.packOpeningItems).values(openingItemValues);

      const userRows = await tx
        .select({ xp: schema.users.xp })
        .from(schema.users)
        .where(eq(schema.users.id, params.userId))
        .for("update");
      const nextXp = (userRows[0]?.xp ?? 0) + xpGained;
      const levelInfo = computeLevelFromXp(nextXp);
      await tx.update(schema.users).set({ xp: nextXp, level: levelInfo.level }).where(eq(schema.users.id, params.userId));

      const albumProgress = await refreshUserStatsTx(tx, params.userId);
      await tx.update(schema.userStats).set({ pityLegendaryCounter: runningPityCounter }).where(eq(schema.userStats.userId, params.userId));
      await evaluateUserAchievementsTx(tx, params.userId);

      const pityStatus = computePityStatus(runningPityCounter);

      return {
        openingId: opening.id,
        replayed: false,
        source: "BUNDLE_VOUCHER",
        pack: {
          id: pack.id,
          code: pack.code,
          name: `${pack.name} · ${validVouchers.length} packs (${itemsDto.length} cartas)`,
          packType: pack.packType as PackType,
        },
        costPaid: 0,
        balanceAfter: walletBalance,
        xpGained,
        newLevel: levelInfo.level,
        openedAt: opening.openedAt.toISOString(),
        albumProgress,
        pity: {
          ...pityStatus,
          wasHardPityTriggered: anyHardPityTriggered,
        },
        items: itemsDto,
        redeemedVoucherIds: redeemedIds,
      };
    });
  }

  async listUserPackOpenings(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ items: PackOpeningHistoryItem[]; total: number }> {
    const db = getDb();
    const offset = (page - 1) * pageSize;

    const [countRows, rows] = await Promise.all([
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.packOpenings)
        .where(eq(schema.packOpenings.userId, userId)),
      db
        .select({
          id: schema.packOpenings.id,
          packCode: schema.packs.code,
          packName: schema.packs.name,
          costPaid: schema.packOpenings.costPaid,
          source: schema.packOpenings.source,
          openedAt: schema.packOpenings.openedAt,
          cardsCount: sql<number>`COUNT(${schema.packOpeningItems.id})::int`,
          newDiscoveriesCount: sql<number>`COUNT(${schema.packOpeningItems.id}) FILTER (WHERE ${schema.packOpeningItems.wasNewDiscovery} = TRUE)::int`,
          maxRankOrder: sql<number>`COALESCE(MAX(${schema.rarities.rankOrder}), 1)::int`,
        })
        .from(schema.packOpenings)
        .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
        .leftJoin(
          schema.packOpeningItems,
          eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id),
        )
        .leftJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
        .where(eq(schema.packOpenings.userId, userId))
        .groupBy(schema.packOpenings.id, schema.packs.code, schema.packs.name)
        .orderBy(desc(schema.packOpenings.openedAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    const rankToCode: Record<number, RarityCode> = {
      1: "COMMON",
      2: "UNCOMMON",
      3: "RARE",
      4: "EPIC",
      5: "LEGENDARY",
    };

    return {
      total: countRows[0]?.count ?? 0,
      items: rows.map((row) => ({
        id: row.id,
        packCode: row.packCode,
        packName: row.packName,
        costPaid: row.costPaid,
        source: row.source,
        openedAt: row.openedAt.toISOString(),
        cardsCount: row.cardsCount,
        newDiscoveriesCount: row.newDiscoveriesCount,
        highestRarityCode: rankToCode[row.maxRankOrder] ?? "COMMON",
      })),
    };
  }
}

export const packsRepository = new DrizzlePacksRepository();
