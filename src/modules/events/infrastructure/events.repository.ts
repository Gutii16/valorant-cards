import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { AppError, ConflictError, NotFoundError } from "@/lib/http/errors";
import { evaluateUserAchievementsTx } from "@/modules/achievements/infrastructure/achievements.repository";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";
import {
  evaluateEventParticipation,
  getEventPhase,
  type EventOverviewDto,
  type EventRewardType,
} from "@/modules/events/domain/types";
import { refreshUserStatsTx } from "@/modules/packs/infrastructure/packs.repository";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class DrizzleEventsRepository {
  async listEvents(userId: string | null): Promise<EventOverviewDto[]> {
    const db = getDb();
    const now = new Date();

    const eventRows = await db
      .select()
      .from(schema.events)
      .where(and(eq(schema.events.isActive, true), isNull(schema.events.deletedAt)))
      .orderBy(asc(schema.events.startsAt));

    if (eventRows.length === 0) {
      return [];
    }

    const eventIds = eventRows.map((e) => e.id);
    const rewardRows = await db
      .select()
      .from(schema.eventRewards)
      .where(
        and(inArray(schema.eventRewards.eventId, eventIds), eq(schema.eventRewards.isActive, true)),
      );

    const claimCountByRewardId = new Map<string, number>();
    if (userId && rewardRows.length > 0) {
      const rewardIds = rewardRows.map((r) => r.id);
      const claimCounts = await db
        .select({
          eventRewardId: schema.eventClaims.eventRewardId,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(schema.eventClaims)
        .where(
          and(
            eq(schema.eventClaims.userId, userId),
            inArray(schema.eventClaims.eventRewardId, rewardIds),
          ),
        )
        .groupBy(schema.eventClaims.eventRewardId);

      for (const row of claimCounts) {
        claimCountByRewardId.set(row.eventRewardId, row.count);
      }
    }

    return eventRows.map((ev) => {
      const phase = getEventPhase(ev.startsAt, ev.endsAt, now);
      const rewards = rewardRows
        .filter((r) => r.eventId === ev.id)
        .map((r) => {
          const userClaimsCount = claimCountByRewardId.get(r.id) ?? 0;
          const capAvailable = r.globalCap === null || r.claimedCount < r.globalCap;
          const canUserClaim =
            phase === "LIVE" &&
            userId !== null &&
            capAvailable &&
            userClaimsCount < r.maxClaimsPerUser;

          return {
            id: r.id,
            rewardType: r.rewardType as EventRewardType,
            rewardConfig:
              r.rewardConfig && typeof r.rewardConfig === "object"
                ? (r.rewardConfig as Record<string, unknown>)
                : {},
            maxClaimsPerUser: r.maxClaimsPerUser,
            globalCap: r.globalCap,
            claimedCount: r.claimedCount,
            userClaimsCount,
            canUserClaim,
          };
        });

      return {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        description: ev.description,
        bannerImageUrl: ev.bannerImageUrl,
        startsAt: ev.startsAt.toISOString(),
        endsAt: ev.endsAt.toISOString(),
        phase,
        participationRules:
          ev.participationRules && typeof ev.participationRules === "object"
            ? (ev.participationRules as Record<string, unknown>)
            : {},
        rewards,
      };
    });
  }

  async claimEventRewardAtomically(params: {
    userId: string;
    eventIdOrSlug: string;
    rewardId: string;
    idempotencyKey: string;
  }): Promise<{
    claimed: true;
    replayed: boolean;
    rewardType: EventRewardType;
    rewardConfig: Record<string, unknown>;
  }> {
    const db = getDb();
    const isUuid = UUID_REGEX.test(params.eventIdOrSlug);

    return db.transaction(async (tx) => {
      const eventRows = await tx
        .select()
        .from(schema.events)
        .where(
          and(
            isUuid
              ? eq(schema.events.id, params.eventIdOrSlug)
              : eq(schema.events.slug, params.eventIdOrSlug),
            eq(schema.events.isActive, true),
            isNull(schema.events.deletedAt),
          ),
        )
        .limit(1);

      const ev = eventRows[0];
      if (!ev) {
        throw new NotFoundError("Evento no encontrado");
      }

      const phase = getEventPhase(ev.startsAt, ev.endsAt);
      if (phase !== "LIVE") {
        throw new ConflictError("Este evento no está activo para reclamar recompensas.");
      }

      const lockedRewards = await tx
        .select()
        .from(schema.eventRewards)
        .where(
          and(
            eq(schema.eventRewards.id, params.rewardId),
            eq(schema.eventRewards.eventId, ev.id),
            eq(schema.eventRewards.isActive, true),
          ),
        )
        .for("update");

      const reward = lockedRewards[0];
      if (!reward) {
        throw new NotFoundError("Recompensa de evento no encontrada");
      }

      const rewardConfig =
        reward.rewardConfig && typeof reward.rewardConfig === "object"
          ? (reward.rewardConfig as Record<string, unknown>)
          : {};

      // Idempotency replay check after acquiring lock
      const existingReplay = await tx
        .select({ id: schema.eventClaims.id })
        .from(schema.eventClaims)
        .where(
          and(
            eq(schema.eventClaims.eventRewardId, reward.id),
            eq(schema.eventClaims.userId, params.userId),
            eq(schema.eventClaims.idempotencyKey, params.idempotencyKey),
          ),
        )
        .limit(1);

      if (existingReplay[0]) {
        return {
          claimed: true,
          replayed: true,
          rewardType: reward.rewardType as EventRewardType,
          rewardConfig,
        };
      }

      if (reward.globalCap !== null && reward.claimedCount >= reward.globalCap) {
        throw new ConflictError("Se alcanzó el límite global de recompensas para este evento.");
      }

      const userClaimRows = await tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.eventClaims)
        .where(
          and(
            eq(schema.eventClaims.eventRewardId, reward.id),
            eq(schema.eventClaims.userId, params.userId),
          ),
        );

      if ((userClaimRows[0]?.count ?? 0) >= reward.maxClaimsPerUser) {
        throw new ConflictError("Ya alcanzaste el máximo de reclamos para esta recompensa.");
      }

      // Check participation conditions
      const [userRow, statsRow] = await Promise.all([
        tx
          .select({ level: schema.users.level })
          .from(schema.users)
          .where(eq(schema.users.id, params.userId))
          .limit(1),
        tx
          .select({
            uniqueCardsCount: schema.userStats.uniqueCardsCount,
            packsOpenedCount: schema.userStats.packsOpenedCount,
          })
          .from(schema.userStats)
          .where(eq(schema.userStats.userId, params.userId))
          .limit(1),
      ]);

      const participation = evaluateEventParticipation(
        ev.participationRules && typeof ev.participationRules === "object"
          ? (ev.participationRules as Record<string, unknown>)
          : {},
        {
          level: userRow[0]?.level ?? 1,
          uniqueCardsCount: statsRow[0]?.uniqueCardsCount ?? 0,
          packsOpenedCount: statsRow[0]?.packsOpenedCount ?? 0,
        },
      );

      if (!participation.eligible) {
        throw new AppError(
          participation.reason ?? "No cumples los requisitos de participación.",
          "FORBIDDEN",
          403,
        );
      }

      await tx
        .update(schema.eventRewards)
        .set({ claimedCount: reward.claimedCount + 1 })
        .where(eq(schema.eventRewards.id, reward.id));

      await tx.insert(schema.eventClaims).values({
        eventRewardId: reward.id,
        userId: params.userId,
        idempotencyKey: params.idempotencyKey,
      });

      const rewardType = reward.rewardType as EventRewardType;
      if (rewardType === "GUTOCOINS") {
        const amount = Number(rewardConfig.amount ?? 0);
        if (amount <= 0 || !Number.isInteger(amount)) {
          throw new AppError("Configuración de recompensa de evento inválida.", "INTERNAL_ERROR", 500);
        }
        await applyWalletLedgerEntryTx(tx, {
          userId: params.userId,
          amount,
          txType: "EVENT_REWARD",
          reason: `Recompensa de evento: ${ev.name}`,
          referenceType: "EVENT",
          referenceId: ev.id,
          idempotencyKey: `event-claim:${params.idempotencyKey}`,
        });
      } else if (rewardType === "CARD") {
        const cardCode = String(rewardConfig.cardCode ?? "");
        const cardRows = await tx
          .select({ id: schema.cards.id })
          .from(schema.cards)
          .where(and(eq(schema.cards.code, cardCode), isNull(schema.cards.deletedAt)))
          .limit(1);
        const card = cardRows[0];
        if (!card) {
          throw new NotFoundError("La carta exclusiva del evento no existe");
        }

        const existingInv = await tx
          .select({ quantity: schema.userInventory.quantity })
          .from(schema.userInventory)
          .where(
            and(
              eq(schema.userInventory.userId, params.userId),
              eq(schema.userInventory.cardId, card.id),
            ),
          )
          .for("update");

        const nextQty = (existingInv[0]?.quantity ?? 0) + 1;
        const now = new Date();
        await tx
          .insert(schema.userInventory)
          .values({
            userId: params.userId,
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
          userId: params.userId,
          cardId: card.id,
          delta: 1,
          balanceAfter: nextQty,
          movementType: "EVENT_REWARD",
          referenceType: "EVENT",
          referenceId: ev.id,
        });

        await refreshUserStatsTx(tx, params.userId);
        await evaluateUserAchievementsTx(tx, params.userId);
      }

      return {
        claimed: true,
        replayed: false,
        rewardType,
        rewardConfig,
      };
    });
  }
}

export const eventsRepository = new DrizzleEventsRepository();
