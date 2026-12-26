import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, or, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { ConflictError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";

export interface DailyMissionDto {
  code: "OPEN_3_PACKS" | "RECYCLE_5_DUPS" | "COMPLETE_1_TRADE";
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string | null;
  completed: boolean;
  claimed: boolean;
}

const MISSION_DEFS: Array<{
  code: DailyMissionDto["code"];
  title: string;
  description: string;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string | null;
}> = [
  {
    code: "OPEN_3_PACKS",
    title: "Abre 3 packs hoy",
    description: "Desde la web o con !pack en Twitch.",
    target: 3,
    rewardLabel: "+60 GC",
    rewardGutocoins: 60,
    rewardPackCode: null,
  },
  {
    code: "RECYCLE_5_DUPS",
    title: "Recicla o fusiona 5 repetidas",
    description: "Usa el reciclaje o la fusión en /inventory.",
    target: 5,
    rewardLabel: "+50 GC",
    rewardGutocoins: 50,
    rewardPackCode: null,
  },
  {
    code: "COMPLETE_1_TRADE",
    title: "Completa 1 intercambio",
    description: "Acepta o completa un trade en /trades.",
    target: 1,
    rewardLabel: "1x Pack Táctico Básico",
    rewardGutocoins: 0,
    rewardPackCode: "BASIC_PACK",
  },
];

function getTodayUtcDateKey(): { dateKey: string; startOfDay: Date } {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const startOfDay = new Date(`${dateKey}T00:00:00.000Z`);
  return { dateKey, startOfDay };
}

async function computeDailyMissionsForUser(userId: string): Promise<{
  dateKey: string;
  missions: DailyMissionDto[];
}> {
  const { dateKey, startOfDay } = getTodayUtcDateKey();
  const db = getDb();

  const [packsRow, recycleRow, tradesRow, claimedRows] = await Promise.all([
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.packOpenings)
      .where(and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfDay))),
    db
      .select({ total: sql<number>`COALESCE(SUM(ABS(${schema.inventoryMovements.delta})), 0)::int` })
      .from(schema.inventoryMovements)
      .where(
        and(
          eq(schema.inventoryMovements.userId, userId),
          inArray(schema.inventoryMovements.movementType, ["DUPLICATE_RECYCLE", "CRAFT_CONSUME"]),
          gte(schema.inventoryMovements.createdAt, startOfDay),
        ),
      ),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.trades)
      .where(
        and(
          or(eq(schema.trades.initiatorUserId, userId), eq(schema.trades.recipientUserId, userId)),
          eq(schema.trades.status, "ACCEPTED"),
          gte(schema.trades.resolvedAt, startOfDay),
        ),
      ),
    db
      .select({ missionCode: schema.userDailyMissionClaims.missionCode })
      .from(schema.userDailyMissionClaims)
      .where(
        and(
          eq(schema.userDailyMissionClaims.userId, userId),
          eq(schema.userDailyMissionClaims.missionDate, dateKey),
        ),
      ),
  ]);

  const progressByCode: Record<DailyMissionDto["code"], number> = {
    OPEN_3_PACKS: packsRow[0]?.count ?? 0,
    RECYCLE_5_DUPS: recycleRow[0]?.total ?? 0,
    COMPLETE_1_TRADE: tradesRow[0]?.count ?? 0,
  };
  const claimedSet = new Set(claimedRows.map((r) => r.missionCode));

  const missions: DailyMissionDto[] = MISSION_DEFS.map((def) => {
    const progress = Math.min(def.target, progressByCode[def.code] ?? 0);
    return {
      ...def,
      progress,
      completed: progress >= def.target,
      claimed: claimedSet.has(def.code),
    };
  });

  return { dateKey, missions };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const data = await computeDailyMissionsForUser(auth.user.id);
    return apiOk(data, {
      requestId: getRequestId(request),
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return apiError(error, request);
  }
}

const claimSchema = z.object({
  missionCode: z.enum(["OPEN_3_PACKS", "RECYCLE_5_DUPS", "COMPLETE_1_TRADE"]),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`daily-mission-claim:${auth.user.id}`);

    const body = claimSchema.parse(await request.json());
    const { dateKey, missions } = await computeDailyMissionsForUser(auth.user.id);
    const targetMission = missions.find((m) => m.code === body.missionCode);

    if (!targetMission) {
      throw new ValidationError("Misión no encontrada.");
    }
    if (!targetMission.completed) {
      throw new ValidationError("Aún no has completado esta misión.");
    }
    if (targetMission.claimed) {
      throw new ConflictError("Ya has reclamado esta misión hoy.");
    }

    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.insert(schema.userDailyMissionClaims).values({
        userId: auth.user.id,
        missionDate: dateKey,
        missionCode: targetMission.code,
        rewardGutocoins: targetMission.rewardGutocoins,
        rewardPackCode: targetMission.rewardPackCode,
      });

      if (targetMission.rewardGutocoins > 0) {
        const walletRows = await tx
          .select({ id: schema.walletAccounts.id, balance: schema.walletAccounts.balance })
          .from(schema.walletAccounts)
          .where(eq(schema.walletAccounts.userId, auth.user.id))
          .limit(1);

        if (walletRows[0]) {
          const nextBalance = walletRows[0].balance + targetMission.rewardGutocoins;
          await tx
            .update(schema.walletAccounts)
            .set({
              balance: nextBalance,
              lifetimeEarned: sql`${schema.walletAccounts.lifetimeEarned} + ${targetMission.rewardGutocoins}`,
              updatedAt: new Date(),
            })
            .where(eq(schema.walletAccounts.id, walletRows[0].id));

          await tx.insert(schema.walletTransactions).values({
            walletAccountId: walletRows[0].id,
            userId: auth.user.id,
            amount: targetMission.rewardGutocoins,
            balanceAfter: nextBalance,
            txType: "DAILY_BONUS",
            reason: `Misión diaria: ${targetMission.title}`,
            referenceType: "DAILY_MISSION",
            idempotencyKey: `mission:${auth.user.id}:${dateKey}:${targetMission.code}`,
          });
        }
      }

      if (targetMission.rewardPackCode) {
        await tx.insert(schema.userPackVouchers).values({
          userId: auth.user.id,
          voucherType: "EVENT_REWARD",
          label: `Misión diaria · ${targetMission.title}`,
          allowedPackCodes: [targetMission.rewardPackCode],
          source: "EVENT",
          idempotencyKey: `mission-pack:${auth.user.id}:${dateKey}:${targetMission.code}:${randomUUID()}`,
        });
      }
    });

    const updated = await computeDailyMissionsForUser(auth.user.id);
    return apiOk(
      { ...updated, claimedCode: targetMission.code, rewardLabel: targetMission.rewardLabel },
      { status: 201, requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
