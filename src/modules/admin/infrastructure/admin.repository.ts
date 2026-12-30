import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { AppError, ConflictError, NotFoundError } from "@/lib/http/errors";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import { refreshUserStatsTx } from "@/modules/packs/infrastructure/packs.repository";
import { listTwitchEventSubAdminData } from "@/modules/twitch/infrastructure/eventsub.repository";
import { recordAuditLog } from "./audit.repository";
import type { z } from "zod";
import type {
  adminCreateAchievementSchema,
  adminCreateCardSchema,
  adminCreateCategorySchema,
  adminCreateCollectionSchema,
  adminCreateEventSchema,
  adminCreatePackSchema,
  adminEconomyAdjustSchema,
  adminGrantCardRewardSchema,
  adminUpdateCardSchema,
  adminUpdateRarityWeightsSchema,
  adminUpdateSettingSchema,
  adminUpdateUserSchema,
} from "@/modules/admin/domain/schemas";

export interface AdminAuditContext {
  actorUserId: string;
  ipHash: string | null;
  requestId: string;
}

export async function getAdminOverviewSnapshot() {
  const db = getDb();
  const [
    usersAgg,
    cardsAgg,
    packsOpenedAgg,
    walletAgg,
    tradesAgg,
    eventsAgg,
    recentAudit,
    usersList,
    cardsList,
    categoriesList,
    collectionsList,
    raritiesList,
    packsList,
    recentTxList,
    recentTradesList,
    eventsList,
    achievementsList,
    settingsList,
  ] = await Promise.all([
    db.select({ total: sql<number>`COUNT(*)::int` }).from(schema.users),
    db
      .select({
        active: sql<number>`COUNT(*) FILTER (WHERE ${schema.cards.isActive} = TRUE AND ${schema.cards.deletedAt} IS NULL)::int`,
        total: sql<number>`COUNT(*)::int`,
      })
      .from(schema.cards),
    db.select({ total: sql<number>`COUNT(*)::int` }).from(schema.packOpenings),
    db
      .select({
        circulating: sql<number>`COALESCE(SUM(${schema.walletAccounts.balance}), 0)::bigint`,
        earned: sql<number>`COALESCE(SUM(${schema.walletAccounts.lifetimeEarned}), 0)::bigint`,
        spent: sql<number>`COALESCE(SUM(${schema.walletAccounts.lifetimeSpent}), 0)::bigint`,
      })
      .from(schema.walletAccounts),
    db
      .select({
        pending: sql<number>`COUNT(*) FILTER (WHERE ${schema.trades.status} = 'PENDING')::int`,
        accepted: sql<number>`COUNT(*) FILTER (WHERE ${schema.trades.status} = 'ACCEPTED')::int`,
      })
      .from(schema.trades),
    db
      .select({
        active: sql<number>`COUNT(*) FILTER (WHERE ${schema.events.isActive} = TRUE AND ${schema.events.deletedAt} IS NULL)::int`,
      })
      .from(schema.events),
    db
      .select({
        id: schema.auditLogs.id,
        action: schema.auditLogs.action,
        entityType: schema.auditLogs.entityType,
        entityId: schema.auditLogs.entityId,
        reason: schema.auditLogs.reason,
        createdAt: schema.auditLogs.createdAt,
        actorUsername: schema.users.username,
      })
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorUserId, schema.users.id))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(50),
    db
      .select({
        id: schema.users.id,
        twitchId: schema.users.twitchId,
        username: schema.users.username,
        displayName: schema.users.displayName,
        communityBadge: schema.users.communityBadge,
        level: schema.users.level,
        isBanned: schema.users.isBanned,
        deletionRequestedAt: schema.users.deletionRequestedAt,
        createdAt: schema.users.createdAt,
        balance: schema.walletAccounts.balance,
        uniqueCards: schema.userStats.uniqueCardsCount,
      })
      .from(schema.users)
      .leftJoin(schema.walletAccounts, eq(schema.walletAccounts.userId, schema.users.id))
      .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .orderBy(desc(schema.users.createdAt))
      .limit(50),
    db
      .select({
        id: schema.cards.id,
        code: schema.cards.code,
        name: schema.cards.name,
        season: schema.cards.season,
        isActive: schema.cards.isActive,
        deletedAt: schema.cards.deletedAt,
        frontImageUrl: schema.cards.frontImageUrl,
        categoryId: schema.cards.categoryId,
        categoryName: schema.cardCategories.name,
        rarityId: schema.cards.rarityId,
        rarityCode: schema.rarities.code,
        rarityName: schema.rarities.name,
      })
      .from(schema.cards)
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .orderBy(asc(schema.cards.code))
      .limit(200),
    db.select().from(schema.cardCategories).orderBy(asc(schema.cardCategories.sortOrder)),
    db
      .select()
      .from(schema.collections)
      .where(isNull(schema.collections.deletedAt))
      .orderBy(asc(schema.collections.season), asc(schema.collections.name)),
    db.select().from(schema.rarities).orderBy(asc(schema.rarities.rankOrder)),
    db
      .select()
      .from(schema.packs)
      .where(isNull(schema.packs.deletedAt))
      .orderBy(asc(schema.packs.costGutocoins)),
    db
      .select({
        id: schema.walletTransactions.id,
        amount: schema.walletTransactions.amount,
        balanceAfter: schema.walletTransactions.balanceAfter,
        txType: schema.walletTransactions.txType,
        reason: schema.walletTransactions.reason,
        createdAt: schema.walletTransactions.createdAt,
        username: schema.users.username,
      })
      .from(schema.walletTransactions)
      .innerJoin(schema.users, eq(schema.walletTransactions.userId, schema.users.id))
      .orderBy(desc(schema.walletTransactions.createdAt))
      .limit(50),
    db
      .select({
        id: schema.trades.id,
        status: schema.trades.status,
        note: schema.trades.note,
        createdAt: schema.trades.createdAt,
        expiresAt: schema.trades.expiresAt,
      })
      .from(schema.trades)
      .orderBy(desc(schema.trades.createdAt))
      .limit(50),
    db
      .select()
      .from(schema.events)
      .where(isNull(schema.events.deletedAt))
      .orderBy(desc(schema.events.startsAt))
      .limit(50),
    db
      .select()
      .from(schema.achievements)
      .where(isNull(schema.achievements.deletedAt))
      .orderBy(asc(schema.achievements.code)),
    db.select().from(schema.systemSettings).orderBy(asc(schema.systemSettings.key)),
  ]);

  const [adminRoleRows, twitchData] = await Promise.all([
    db
      .select({ userId: schema.userRoles.userId, role: schema.userRoles.role })
      .from(schema.userRoles)
      .where(eq(schema.userRoles.role, "ADMIN")),
    listTwitchEventSubAdminData(),
  ]);
  const adminUserIds = new Set(adminRoleRows.map((r) => r.userId));

  return {
    kpis: {
      totalUsers: usersAgg[0]?.total ?? 0,
      activeCards: cardsAgg[0]?.active ?? 0,
      totalCards: cardsAgg[0]?.total ?? 0,
      packsOpened: packsOpenedAgg[0]?.total ?? 0,
      gutocoinsCirculating: Number(walletAgg[0]?.circulating ?? 0),
      gutocoinsEarned: Number(walletAgg[0]?.earned ?? 0),
      gutocoinsSpent: Number(walletAgg[0]?.spent ?? 0),
      pendingTrades: tradesAgg[0]?.pending ?? 0,
      acceptedTrades: tradesAgg[0]?.accepted ?? 0,
      activeEvents: eventsAgg[0]?.active ?? 0,
    },
    users: usersList.map((u) => ({
      ...u,
      balance: u.balance ?? 0,
      uniqueCards: u.uniqueCards ?? 0,
      isAdmin: adminUserIds.has(u.id),
      deletionRequestedAt: u.deletionRequestedAt ? u.deletionRequestedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    })),
    cards: cardsList.map((c) => ({
      ...c,
      deletedAt: c.deletedAt ? c.deletedAt.toISOString() : null,
    })),
    categories: categoriesList.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      description: c.description,
      icon: c.icon,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
    })),
    collections: collectionsList.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      season: c.season,
      countsForMainAlbum: c.countsForMainAlbum,
      isActive: c.isActive,
    })),
    rarities: raritiesList.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      rankOrder: r.rankOrder,
      defaultWeightBps: r.defaultWeightBps,
      colorHex: r.colorHex,
      isActive: r.isActive,
    })),
    packs: packsList.map((p) => ({
      id: p.id,
      code: p.code,
      packType: p.packType,
      name: p.name,
      cardsCount: p.cardsCount,
      costGutocoins: p.costGutocoins,
      useGlobalRarityWeights: p.useGlobalRarityWeights,
      guaranteedSlots: p.guaranteedSlots,
      isActive: p.isActive,
    })),
    transactions: recentTxList.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
    })),
    trades: recentTradesList.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      expiresAt: t.expiresAt.toISOString(),
    })),
    events: eventsList.map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      isActive: e.isActive,
    })),
    achievements: achievementsList.map((a) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      ruleType: a.ruleType,
      rewardGutocoins: a.rewardGutocoins,
      rewardXp: a.rewardXp,
      isActive: a.isActive,
    })),
    settings: settingsList.map((s) => ({
      key: s.key,
      value: s.value,
      description: s.description,
      updatedAt: s.updatedAt.toISOString(),
    })),
    auditLogs: recentAudit.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      reason: l.reason,
      actorUsername: l.actorUsername ?? "system",
      createdAt: l.createdAt.toISOString(),
    })),
    twitch: twitchData,
  };
}

export async function createCardAdmin(
  input: z.infer<typeof adminCreateCardSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.cards)
      .values({
        code: input.code.toUpperCase(),
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        subcategory: input.subcategory ?? null,
        rarityId: input.rarityId,
        frontImageUrl: input.frontImageUrl,
        backImageUrl: input.backImageUrl ?? null,
        season: input.season,
        countsForMainAlbum: input.countsForMainAlbum,
        isActive: input.isActive,
        metadata: input.metadata,
      })
      .returning();

    const card = inserted[0];
    if (!card) throw new Error("Failed to create card");

    if (input.collectionId) {
      let slot = input.slotNumber;
      if (!slot) {
        const maxRows = await tx
          .select({ max: sql<number>`COALESCE(MAX(${schema.collectionCards.slotNumber}), 0)::int` })
          .from(schema.collectionCards)
          .where(eq(schema.collectionCards.collectionId, input.collectionId));
        slot = (maxRows[0]?.max ?? 0) + 1;
      }
      await tx.insert(schema.collectionCards).values({
        collectionId: input.collectionId,
        cardId: card.id,
        slotNumber: slot,
      });
    }

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "CARD_CREATED",
        entityType: "card",
        entityId: card.id,
        afterState: { code: card.code, name: card.name, rarityId: card.rarityId },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return card;
  });
}

export async function updateCardAdmin(
  cardId: string,
  input: z.infer<typeof adminUpdateCardSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(schema.cards)
      .where(eq(schema.cards.id, cardId))
      .limit(1);
    const before = existingRows[0];
    if (!before) throw new NotFoundError("Carta no encontrada");

    const updatedRows = await tx
      .update(schema.cards)
      .set(input)
      .where(eq(schema.cards.id, cardId))
      .returning();
    const after = updatedRows[0]!;

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "CARD_UPDATED",
        entityType: "card",
        entityId: cardId,
        beforeState: { name: before.name, isActive: before.isActive, rarityId: before.rarityId },
        afterState: { name: after.name, isActive: after.isActive, rarityId: after.rarityId },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return after;
  });
}

export async function softDeleteCardAdmin(
  cardId: string,
  reason: string,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(schema.cards)
      .where(eq(schema.cards.id, cardId))
      .limit(1);
    const before = existingRows[0];
    if (!before) throw new NotFoundError("Carta no encontrada");

    await tx
      .update(schema.cards)
      .set({ isActive: false, deletedAt: new Date() })
      .where(eq(schema.cards.id, cardId));

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "CARD_SOFT_DELETED",
        entityType: "card",
        entityId: cardId,
        reason,
        beforeState: { code: before.code, isActive: before.isActive },
        afterState: { code: before.code, isActive: false, deleted: true },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { deleted: true, cardId };
  });
}

export async function updateGlobalRarityWeightsAdmin(
  input: z.infer<typeof adminUpdateRarityWeightsSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const beforeRows = await tx
      .select({ id: schema.rarities.id, code: schema.rarities.code, bps: schema.rarities.defaultWeightBps })
      .from(schema.rarities)
      .where(eq(schema.rarities.isActive, true));

    for (const item of input.weights) {
      await tx
        .update(schema.rarities)
        .set({ defaultWeightBps: item.weightBps })
        .where(eq(schema.rarities.id, item.rarityId));
    }

    // DB-level invariant check guarantees active weights sum to 10000 bps
    await tx.execute(sql`SELECT public.assert_global_rarity_weights_sum_10000()`);

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "RARITY_WEIGHTS_UPDATED",
        entityType: "rarities",
        entityId: "global",
        reason: input.reason,
        beforeState: { weights: beforeRows },
        afterState: { weights: input.weights },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { updated: true };
  });
}

export async function createCategoryAdmin(
  input: z.infer<typeof adminCreateCategorySchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx.insert(schema.cardCategories).values(input).returning();
    const cat = inserted[0]!;
    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "CATEGORY_CREATED",
        entityType: "card_category",
        entityId: cat.id,
        afterState: { code: cat.code, name: cat.name },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );
    return cat;
  });
}

export async function createCollectionAdmin(
  input: z.infer<typeof adminCreateCollectionSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx.insert(schema.collections).values(input).returning();
    const col = inserted[0]!;
    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "COLLECTION_CREATED",
        entityType: "collection",
        entityId: col.id,
        afterState: { slug: col.slug, name: col.name, season: col.season },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );
    return col;
  });
}

export async function createPackAdmin(
  input: z.infer<typeof adminCreatePackSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.packs)
      .values({
        code: input.code,
        packType: input.packType,
        name: input.name,
        description: input.description,
        imageUrl: input.imageUrl ?? null,
        cardsCount: input.cardsCount,
        costGutocoins: input.costGutocoins,
        useGlobalRarityWeights: input.useGlobalRarityWeights,
        guaranteedMinRarityId: input.guaranteedMinRarityId ?? null,
        guaranteedSlots: input.guaranteedSlots,
        isActive: input.isActive,
      })
      .returning();

    const pack = inserted[0]!;

    if (!input.useGlobalRarityWeights && input.customWeights) {
      await tx.insert(schema.packRarityWeights).values(
        input.customWeights.map((w) => ({
          packId: pack.id,
          rarityId: w.rarityId,
          weightBps: w.weightBps,
        })),
      );
      await tx.execute(sql`SELECT public.assert_pack_rarity_weights_sum_10000(${pack.id}::uuid)`);
    }

    if (input.collectionId) {
      await tx.insert(schema.packCardPools).values({
        packId: pack.id,
        collectionId: input.collectionId,
        weightMultiplier: 100,
      });
    }

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "PACK_CREATED",
        entityType: "pack",
        entityId: pack.id,
        afterState: {
          code: pack.code,
          name: pack.name,
          costGutocoins: pack.costGutocoins,
          cardsCount: pack.cardsCount,
        },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return pack;
  });
}

export async function adjustUserEconomyAdmin(
  input: z.infer<typeof adminEconomyAdjustSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const normalized = input.targetUsername.replace(/^@/, "").trim().toLowerCase();
    const userRows = await tx
      .select({ id: schema.users.id, username: schema.users.username })
      .from(schema.users)
      .where(sql`LOWER(${schema.users.username}) = ${normalized}`)
      .limit(1);

    const target = userRows[0];
    if (!target) throw new NotFoundError("Usuario destino no encontrado");

    const ledger = await applyWalletLedgerEntryTx(tx, {
      userId: target.id,
      amount: input.amount,
      txType: input.amount > 0 ? "ADMIN_CREDIT" : "ADMIN_DEBIT",
      reason: input.reason,
      referenceType: "ADMIN_ADJUSTMENT",
      createdBy: audit.actorUserId,
    });

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: input.amount > 0 ? "ECONOMY_ADMIN_CREDIT" : "ECONOMY_ADMIN_DEBIT",
        entityType: "wallet_account",
        entityId: target.id,
        reason: input.reason,
        afterState: {
          username: target.username,
          amount: input.amount,
          balanceAfter: ledger.balanceAfter,
          transactionId: ledger.transactionId,
        },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return {
      userId: target.id,
      username: target.username,
      balanceAfter: ledger.balanceAfter,
      transactionId: ledger.transactionId,
    };
  });
}

export async function grantCardRewardAdmin(
  input: z.infer<typeof adminGrantCardRewardSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const normalized = input.targetUsername.replace(/^@/, "").trim().toLowerCase();
    const [userRows, cardRows] = await Promise.all([
      tx
        .select({ id: schema.users.id, username: schema.users.username })
        .from(schema.users)
        .where(sql`LOWER(${schema.users.username}) = ${normalized}`)
        .limit(1),
      tx
        .select({ id: schema.cards.id, code: schema.cards.code, name: schema.cards.name })
        .from(schema.cards)
        .where(and(eq(schema.cards.id, input.cardId), isNull(schema.cards.deletedAt)))
        .limit(1),
    ]);

    const target = userRows[0];
    const card = cardRows[0];
    if (!target) throw new NotFoundError("Usuario destino no encontrado");
    if (!card) throw new NotFoundError("Carta no encontrada");

    const existingInv = await tx
      .select({ quantity: schema.userInventory.quantity })
      .from(schema.userInventory)
      .where(
        and(
          eq(schema.userInventory.userId, target.id),
          eq(schema.userInventory.cardId, card.id),
        ),
      )
      .for("update");

    const nextQty = (existingInv[0]?.quantity ?? 0) + input.quantity;
    const now = new Date();

    await tx
      .insert(schema.userInventory)
      .values({
        userId: target.id,
        cardId: card.id,
        quantity: nextQty,
        lockedQuantity: 0,
        firstAcquiredAt: now,
        lastAcquiredAt: now,
      })
      .onConflictDoUpdate({
        target: [schema.userInventory.userId, schema.userInventory.cardId],
        set: { quantity: nextQty, lastAcquiredAt: now },
      });

    await tx.insert(schema.inventoryMovements).values({
      userId: target.id,
      cardId: card.id,
      delta: input.quantity,
      balanceAfter: nextQty,
      movementType: "ADMIN_GRANT",
      referenceType: "ADMIN_REWARD",
    });

    await refreshUserStatsTx(tx, target.id);
    await evaluateUserAchievementsTx(tx, target.id);

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "REWARD_CARD_GRANTED",
        entityType: "user_inventory",
        entityId: `${target.id}:${card.id}`,
        reason: input.reason,
        afterState: {
          username: target.username,
          cardCode: card.code,
          quantityAdded: input.quantity,
          balanceAfter: nextQty,
        },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { username: target.username, cardCode: card.code, newQuantity: nextQty };
  });
}

export async function updateUserAdmin(
  input: z.infer<typeof adminUpdateUserSchema>,
  audit: AdminAuditContext,
) {
  if (input.userId === audit.actorUserId && (input.isBanned === true || input.grantAdmin === false)) {
    throw new ConflictError("No puedes suspender ni revocar tu propio rol de administrador.");
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({
        id: schema.users.id,
        username: schema.users.username,
        isBanned: schema.users.isBanned,
        communityBadge: schema.users.communityBadge,
      })
      .from(schema.users)
      .where(eq(schema.users.id, input.userId))
      .limit(1);

    const user = existing[0];
    if (!user) throw new NotFoundError("Usuario no encontrado");

    if (input.isBanned !== undefined || input.communityBadge !== undefined) {
      await tx
        .update(schema.users)
        .set({
          ...(input.isBanned !== undefined ? { isBanned: input.isBanned } : {}),
          ...(input.communityBadge !== undefined ? { communityBadge: input.communityBadge } : {}),
        })
        .where(eq(schema.users.id, input.userId));
    }

    if (input.grantAdmin === true) {
      await tx
        .insert(schema.userRoles)
        .values({ userId: input.userId, role: "ADMIN", grantedBy: audit.actorUserId })
        .onConflictDoNothing();
    } else if (input.grantAdmin === false) {
      await tx
        .delete(schema.userRoles)
        .where(and(eq(schema.userRoles.userId, input.userId), eq(schema.userRoles.role, "ADMIN")));
    }

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "USER_ADMIN_UPDATED",
        entityType: "user",
        entityId: input.userId,
        reason: input.reason,
        beforeState: { isBanned: user.isBanned },
        afterState: { isBanned: input.isBanned ?? user.isBanned, grantAdmin: input.grantAdmin },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { updated: true };
  });
}

export async function createEventAdmin(
  input: z.infer<typeof adminCreateEventSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.events)
      .values({
        slug: input.slug,
        name: input.name,
        description: input.description,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        participationRules: { minLevel: input.minLevel },
        isActive: true,
      })
      .returning();

    const ev = inserted[0]!;

    if (input.rewardGutocoins > 0) {
      await tx.insert(schema.eventRewards).values({
        eventId: ev.id,
        rewardType: "GUTOCOINS",
        rewardConfig: {
          amount: input.rewardGutocoins,
          label: `${input.rewardGutocoins} GutoCredits de Evento`,
        },
        maxClaimsPerUser: 1,
        globalCap: input.globalCap ?? null,
        isActive: true,
      });
    }

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "EVENT_CREATED",
        entityType: "event",
        entityId: ev.id,
        afterState: { slug: ev.slug, name: ev.name },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return ev;
  });
}

export async function createAchievementAdmin(
  input: z.infer<typeof adminCreateAchievementSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const ruleConfig =
      input.ruleType === "COMPLETE_CATEGORY"
        ? { categoryCode: input.categoryCode ?? "AGENTS" }
        : { threshold: input.threshold ?? 1 };

    const inserted = await tx
      .insert(schema.achievements)
      .values({
        code: input.code,
        name: input.name,
        description: input.description,
        ruleType: input.ruleType,
        ruleConfig,
        rewardGutocoins: input.rewardGutocoins,
        rewardXp: input.rewardXp,
      })
      .returning();

    const ach = inserted[0]!;

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "ACHIEVEMENT_CREATED",
        entityType: "achievement",
        entityId: ach.id,
        afterState: { code: ach.code, name: ach.name, ruleType: ach.ruleType },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return ach;
  });
}

export async function updateSystemSettingAdmin(
  input: z.infer<typeof adminUpdateSettingSchema>,
  audit: AdminAuditContext,
) {
  if (input.value === undefined) {
    throw new AppError("El valor de configuración es obligatorio", "VALIDATION_ERROR", 400);
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const prev = await tx
      .select()
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, input.key))
      .limit(1);

    await tx
      .insert(schema.systemSettings)
      .values({
        key: input.key,
        value: input.value as Record<string, unknown>,
        description: input.description ?? prev[0]?.description ?? "",
        updatedBy: audit.actorUserId,
      })
      .onConflictDoUpdate({
        target: schema.systemSettings.key,
        set: {
          value: input.value as Record<string, unknown>,
          ...(input.description ? { description: input.description } : {}),
          updatedBy: audit.actorUserId,
        },
      });

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "SYSTEM_SETTING_UPDATED",
        entityType: "system_setting",
        entityId: input.key,
        reason: input.reason,
        beforeState: prev[0] ? { value: prev[0].value } : null,
        afterState: { value: input.value },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { key: input.key, updated: true };
  });
}
