import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { NotFoundError } from "@/lib/http/errors";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import type { AdminAuditContext } from "@/modules/admin/infrastructure/admin.repository";
import { recordAuditLog } from "@/modules/admin/infrastructure/audit.repository";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import {
  grantPackVouchersTx,
  refreshUserStatsTx,
} from "@/modules/packs/infrastructure/packs.repository";
import {
  adminCreateTwitchRuleSchema,
  canExecuteLiveTwitchRewards,
  extractTwitchActorId,
  isSupportedEventSubType,
  matchesEventSubRuleConditions,
} from "@/modules/twitch/domain/eventsub";

export interface EventSubProcessResult {
  duplicate: boolean;
  status: "DUPLICATE" | "PROCESSED" | "DRY_RUN" | "IGNORED" | "FAILED";
  eventRecordId?: string;
  matchedRuleId?: string;
}

export async function processVerifiedEventSubNotification(params: {
  messageId: string;
  subscriptionType: string;
  messageTimestamp: Date;
  eventPayload: Record<string, unknown>;
  secretConfigured: boolean;
  envLiveFlag: boolean;
}): Promise<EventSubProcessResult> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const supportedType = isSupportedEventSubType(params.subscriptionType)
      ? params.subscriptionType
      : null;
    const twitchActorId = supportedType
      ? extractTwitchActorId(supportedType, params.eventPayload)
      : null;

    // 1. Atomic database-level deduplication by Twitch-Eventsub-Message-Id
    const inserted = await tx
      .insert(schema.twitchEvents)
      .values({
        twitchMessageId: params.messageId,
        eventType: params.subscriptionType,
        twitchUserId: twitchActorId,
        messageTimestamp: params.messageTimestamp,
        payload: params.eventPayload,
        status: "RECEIVED",
      })
      .onConflictDoNothing({ target: schema.twitchEvents.twitchMessageId })
      .returning({ id: schema.twitchEvents.id });

    const eventRow = inserted[0];
    if (!eventRow) {
      return { duplicate: true, status: "DUPLICATE" };
    }

    if (!supportedType || !twitchActorId) {
      await tx
        .update(schema.twitchEvents)
        .set({ status: "IGNORED", processedAt: new Date() })
        .where(eq(schema.twitchEvents.id, eventRow.id));
      return { duplicate: false, status: "IGNORED", eventRecordId: eventRow.id };
    }

    // 2. Resolve registered user by canonical immutable Twitch ID
    const userRows = await tx
      .select({ id: schema.users.id, isBanned: schema.users.isBanned })
      .from(schema.users)
      .where(eq(schema.users.twitchId, twitchActorId))
      .limit(1);

    const user = userRows[0];
    if (!user || user.isBanned) {
      await tx
        .update(schema.twitchEvents)
        .set({ status: "IGNORED", processedAt: new Date() })
        .where(eq(schema.twitchEvents.id, eventRow.id));
      return { duplicate: false, status: "IGNORED", eventRecordId: eventRow.id };
    }

    // 3. Find enabled matching reward rule
    const rules = await tx
      .select()
      .from(schema.twitchRewardRules)
      .where(
        and(
          eq(schema.twitchRewardRules.eventType, params.subscriptionType),
          eq(schema.twitchRewardRules.isEnabled, true),
        ),
      );

    const matchedRule = rules.find((rule) =>
      matchesEventSubRuleConditions(
        params.subscriptionType as Parameters<typeof matchesEventSubRuleConditions>[0],
        rule.conditions && typeof rule.conditions === "object"
          ? (rule.conditions as Record<string, unknown>)
          : {},
        params.eventPayload,
      ),
    );

    if (!matchedRule) {
      await tx
        .update(schema.twitchEvents)
        .set({
          resolvedUserId: user.id,
          status: "IGNORED",
          processedAt: new Date(),
        })
        .where(eq(schema.twitchEvents.id, eventRow.id));
      return { duplicate: false, status: "IGNORED", eventRecordId: eventRow.id };
    }

    // 4. Cooldown enforcement per user + rule
    if (matchedRule.cooldownSeconds > 0) {
      const cutoff = new Date(Date.now() - matchedRule.cooldownSeconds * 1000);
      const recentProcessed = await tx
        .select({ id: schema.twitchEvents.id })
        .from(schema.twitchEvents)
        .where(
          and(
            eq(schema.twitchEvents.resolvedUserId, user.id),
            eq(schema.twitchEvents.ruleId, matchedRule.id),
            eq(schema.twitchEvents.status, "PROCESSED"),
            gt(schema.twitchEvents.processedAt, cutoff),
          ),
        )
        .limit(1);

      if (recentProcessed[0]) {
        await tx
          .update(schema.twitchEvents)
          .set({
            resolvedUserId: user.id,
            ruleId: matchedRule.id,
            status: "IGNORED",
            errorMessage: "Cooldown activo para esta regla",
            processedAt: new Date(),
          })
          .where(eq(schema.twitchEvents.id, eventRow.id));
        return {
          duplicate: false,
          status: "IGNORED",
          eventRecordId: eventRow.id,
          matchedRuleId: matchedRule.id,
        };
      }
    }

    // 5. Check master live rewards safeguard (DB setting + env flag + secret)
    const settingRows = await tx
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "eventsub_rewards_live_enabled"))
      .limit(1);
    const dbLiveFlag = settingRows[0]?.value === true;

    const liveEnabled = canExecuteLiveTwitchRewards({
      secretConfigured: params.secretConfigured,
      envLiveFlag: params.envLiveFlag,
      dbLiveFlag,
    });

    if (!liveEnabled) {
      // Safe DRY_RUN: event & matched rule are logged without distributing real rewards
      await tx
        .update(schema.twitchEvents)
        .set({
          resolvedUserId: user.id,
          ruleId: matchedRule.id,
          status: "DRY_RUN",
          processedAt: new Date(),
        })
        .where(eq(schema.twitchEvents.id, eventRow.id));

      return {
        duplicate: false,
        status: "DRY_RUN",
        eventRecordId: eventRow.id,
        matchedRuleId: matchedRule.id,
      };
    }

    // 6. Execute live reward atomically (only when explicitly enabled after setup)
    const rewardConfig =
      matchedRule.rewardConfig && typeof matchedRule.rewardConfig === "object"
        ? (matchedRule.rewardConfig as Record<string, unknown>)
        : {};

    if (matchedRule.rewardType === "GUTOCOINS") {
      const amount = Number(rewardConfig.amount ?? 0);
      if (amount > 0 && Number.isInteger(amount)) {
        await applyWalletLedgerEntryTx(tx, {
          userId: user.id,
          amount,
          txType: "TWITCH_REWARD",
          reason: `Recompensa Twitch EventSub (${params.subscriptionType}): ${matchedRule.name}`,
          referenceType: "TWITCH_EVENT",
          referenceId: eventRow.id,
          idempotencyKey: `twitch-eventsub:${params.messageId}`,
        });
      }
    } else if (matchedRule.rewardType === "PACK_VOUCHER") {
      const voucherType =
        rewardConfig.voucherType === "TWITCH_BITS_SPECIAL"
          ? "TWITCH_BITS_SPECIAL"
          : "TWITCH_SUB_CHOICE";
      const source = voucherType === "TWITCH_BITS_SPECIAL" ? "TWITCH_BITS" : "TWITCH_SUB";
      const count = Math.max(1, Math.min(10, Number(rewardConfig.count ?? 1)));
      const label =
        typeof rewardConfig.label === "string" && rewardConfig.label.trim().length > 0
          ? rewardConfig.label.trim()
          : matchedRule.name;
      const allowedPackCodes = Array.isArray(rewardConfig.allowedPackCodes)
        ? rewardConfig.allowedPackCodes.filter((c): c is string => typeof c === "string" && c.length > 0)
        : voucherType === "TWITCH_BITS_SPECIAL"
          ? ["SPECIAL_PACK", "PREMIUM_PACK"]
          : ["BASIC_PACK", "PREMIUM_PACK", "SPECIAL_PACK", "LEGENDARY_PACK"];

      await grantPackVouchersTx(tx, {
        userId: user.id,
        voucherType,
        label,
        allowedPackCodes,
        source,
        count,
        idempotencyBaseKey: `twitch-eventsub:${params.messageId}`,
      });
    } else if (matchedRule.rewardType === "CARD") {
      const cardCode = String(rewardConfig.cardCode ?? "");
      const cardRows = await tx
        .select({ id: schema.cards.id })
        .from(schema.cards)
        .where(and(eq(schema.cards.code, cardCode), isNull(schema.cards.deletedAt)))
        .limit(1);
      const card = cardRows[0];
      if (card) {
        const existingInv = await tx
          .select({ quantity: schema.userInventory.quantity })
          .from(schema.userInventory)
          .where(
            and(
              eq(schema.userInventory.userId, user.id),
              eq(schema.userInventory.cardId, card.id),
            ),
          )
          .for("update");
        const nextQty = (existingInv[0]?.quantity ?? 0) + 1;
        const now = new Date();
        await tx
          .insert(schema.userInventory)
          .values({
            userId: user.id,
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
          userId: user.id,
          cardId: card.id,
          delta: 1,
          balanceAfter: nextQty,
          movementType: "EVENT_REWARD",
          referenceType: "TWITCH_EVENT",
          referenceId: eventRow.id,
        });

        await refreshUserStatsTx(tx, user.id);
        await evaluateUserAchievementsTx(tx, user.id);
      }
    }

    await tx
      .update(schema.twitchEvents)
      .set({
        resolvedUserId: user.id,
        ruleId: matchedRule.id,
        status: "PROCESSED",
        processedAt: new Date(),
      })
      .where(eq(schema.twitchEvents.id, eventRow.id));

    return {
      duplicate: false,
      status: "PROCESSED",
      eventRecordId: eventRow.id,
      matchedRuleId: matchedRule.id,
    };
  });
}

export async function listTwitchEventSubAdminData() {
  const db = getDb();
  const [rules, recentEvents] = await Promise.all([
    db.select().from(schema.twitchRewardRules).orderBy(desc(schema.twitchRewardRules.createdAt)),
    db.select().from(schema.twitchEvents).orderBy(desc(schema.twitchEvents.createdAt)).limit(50),
  ]);

  return {
    rules: rules.map((r) => ({
      id: r.id,
      eventType: r.eventType,
      name: r.name,
      isEnabled: r.isEnabled,
      rewardType: r.rewardType,
      rewardConfig: r.rewardConfig as Record<string, unknown>,
      conditions: r.conditions as Record<string, unknown>,
      cooldownSeconds: r.cooldownSeconds,
    })),
    events: recentEvents.map((e) => ({
      id: e.id,
      twitchMessageId: e.twitchMessageId,
      eventType: e.eventType,
      twitchUserId: e.twitchUserId,
      status: e.status,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

export async function createTwitchRuleAdmin(
  input: z.infer<typeof adminCreateTwitchRuleSchema>,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const conditions: Record<string, unknown> = {};
    if (input.minViewers !== undefined) conditions.minViewers = input.minViewers;
    if (input.minTier !== undefined) conditions.minTier = input.minTier;

    const rewardConfig: Record<string, unknown> =
      input.rewardType === "GUTOCOINS"
        ? { amount: input.rewardAmount ?? 100 }
        : input.rewardType === "CARD"
          ? { cardCode: input.cardCode ?? "" }
          : { packCode: "BASIC_PACK" };

    const inserted = await tx
      .insert(schema.twitchRewardRules)
      .values({
        eventType: input.eventType,
        name: input.name,
        isEnabled: input.isEnabled,
        conditions,
        rewardType: input.rewardType,
        rewardConfig,
        cooldownSeconds: input.cooldownSeconds,
        updatedBy: audit.actorUserId,
      })
      .returning();

    const rule = inserted[0]!;

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "TWITCH_RULE_CREATED",
        entityType: "twitch_reward_rule",
        entityId: rule.id,
        afterState: { eventType: rule.eventType, name: rule.name, isEnabled: rule.isEnabled },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return rule;
  });
}

export async function toggleTwitchRuleAdmin(
  ruleId: string,
  isEnabled: boolean,
  audit: AdminAuditContext,
) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(schema.twitchRewardRules)
      .where(eq(schema.twitchRewardRules.id, ruleId))
      .limit(1);
    const before = existing[0];
    if (!before) throw new NotFoundError("Regla de Twitch EventSub no encontrada");

    await tx
      .update(schema.twitchRewardRules)
      .set({ isEnabled, updatedBy: audit.actorUserId })
      .where(eq(schema.twitchRewardRules.id, ruleId));

    await recordAuditLog(
      {
        actorUserId: audit.actorUserId,
        action: "TWITCH_RULE_TOGGLED",
        entityType: "twitch_reward_rule",
        entityId: ruleId,
        beforeState: { isEnabled: before.isEnabled },
        afterState: { isEnabled },
        ipHash: audit.ipHash,
        requestId: audit.requestId,
      },
      tx,
    );

    return { ruleId, isEnabled };
  });
}
