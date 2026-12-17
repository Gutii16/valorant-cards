import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import { NotFoundError } from "@/lib/http/errors";
import {
  type CardCategoryCode,
  type RarityCode,
  type RarityWeightEntry,
} from "@/modules/cards/domain/rarities";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import {
  assertPackAvailable,
  isPackAvailableAt,
  rollPackSlots,
  type PackCatalogDto,
  type PoolCardCandidate,
} from "@/modules/packs/domain/pack-engine";
import type { PackType } from "@/modules/packs/domain/types";
import { computeLevelFromXp } from "@/modules/users/domain/level";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export interface PackOpeningResultDto {
  openingId: string;
  replayed: boolean;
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
export async function refreshUserStatsTx(tx: DbTx, userId: string): Promise<void> {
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

  async openPackAtomically(params: {
    userId: string;
    packIdOrCode: string;
    idempotencyKey: string;
  }): Promise<PackOpeningResultDto> {
    const db = getDb();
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
        throw new NotFoundError("Cuenta de Gutocoins no encontrada");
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

      // 3. Load and validate pack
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
        throw new NotFoundError("Sobre no encontrado");
      }

      assertPackAvailable(pack);

      // 4. Load active rarities, custom weights and card pool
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

      // Resolve eligible cards from pool rows
      const collectionIds = poolRows
        .map((p) => p.collectionId)
        .filter((id): id is string => id !== null);
      const categoryIds = poolRows
        .map((p) => p.categoryId)
        .filter((id): id is string => id !== null);
      const explicitCardIds = poolRows
        .map((p) => p.cardId)
        .filter((id): id is string => id !== null);

      const candidateMap = new Map<string, PoolCardCandidate>();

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

      for (const row of allActiveCards) {
        let matchedMultiplier = 0;

        if (poolRows.length === 0) {
          // Fallback: if admin hasn't defined explicit pools, allow main album active cards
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

        if (matchedMultiplier > 0 && (explicitCardIds.length > 0 || categoryIds.length > 0 || collectionIds.length > 0 || poolRows.length === 0)) {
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

      // 5. Server-side cryptographic RNG roll (BEFORE debiting so invalid pool never charges user)
      const { slots, weightsSnapshot } = rollPackSlots({
        cardsCount: pack.cardsCount,
        guaranteedSlots: pack.guaranteedSlots,
        guaranteedMinRankOrder: guaranteedMinRarity?.rankOrder ?? null,
        effectiveWeights,
        poolCandidates: Array.from(candidateMap.values()),
      });

      // 6. Atomic Gutocoins debit via ledger
      let walletTransactionId: string | null = null;
      let balanceAfter = wallet.balance;

      if (pack.costGutocoins > 0) {
        const ledgerResult = await applyWalletLedgerEntryTx(tx, {
          userId: params.userId,
          amount: -pack.costGutocoins,
          txType: "PACK_PURCHASE",
          reason: `Apertura de sobre: ${pack.name}`,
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
          costPaid: pack.costGutocoins,
          walletTransactionId,
          source: "PURCHASE",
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

      // 10. Recompute user_stats and evaluate automatic achievements atomically
      await refreshUserStatsTx(tx, params.userId);
      await evaluateUserAchievementsTx(tx, params.userId);

      return {
        openingId: opening.id,
        replayed: false,
        pack: {
          id: pack.id,
          code: pack.code,
          name: pack.name,
          packType: pack.packType as PackType,
        },
        costPaid: pack.costGutocoins,
        balanceAfter,
        xpGained,
        newLevel: levelInfo.level,
        openedAt: opening.openedAt.toISOString(),
        items: itemsDto,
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
