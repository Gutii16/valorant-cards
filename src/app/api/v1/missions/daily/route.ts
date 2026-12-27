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
  code:
    | "OPEN_3_PACKS"
    | "RECYCLE_5_DUPS"
    | "COMPLETE_1_TRADE"
    | "WEEKLY_OPEN_15_PACKS"
    | "WEEKLY_COMPLETE_5_TRADES"
    | "WEEKLY_RECYCLE_25_DUPS";
  cadence: "DAILY" | "WEEKLY";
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
  cadence: DailyMissionDto["cadence"];
  title: string;
  description: string;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string | null;
}> = [
  {
    code: "OPEN_3_PACKS",
    cadence: "DAILY",
    title: "Abre 3 packs hoy",
    description: "Desde la web o con !pack en Twitch.",
    target: 3,
    rewardLabel: "+60 GC",
    rewardGutocoins: 60,
    rewardPackCode: null,
  },
  {
    code: "RECYCLE_5_DUPS",
    cadence: "DAILY",
    title: "Recicla 5 repetidas",
    description: "Usa el reciclaje de duplicados en /inventory.",
    target: 5,
    rewardLabel: "+50 GC",
    rewardGutocoins: 50,
    rewardPackCode: null,
  },
  {
    code: "COMPLETE_1_TRADE",
    cadence: "DAILY",
    title: "Completa 1 intercambio",
    description: "Acepta o completa un trade en /trades.",
    target: 1,
    rewardLabel: "1x Pack Táctico Básico",
    rewardGutocoins: 0,
    rewardPackCode: "BASIC_PACK",
  },
  {
    code: "WEEKLY_OPEN_15_PACKS",
    cadence: "WEEKLY",
    title: "Abre 15 packs esta semana",
    description: "Acumula 15 aperturas entre la web y !pack en Twitch.",
    target: 15,
    rewardLabel: "1x Pack División Platino",
    rewardGutocoins: 0,
    rewardPackCode: "PREMIUM_PACK",
  },
  {
    code: "WEEKLY_COMPLETE_5_TRADES",
    cadence: "WEEKLY",
    title: "Completa 5 intercambios",
    description: "Cierra 5 intercambios aceptados esta semana en /trades.",
    target: 5,
    rewardLabel: "+250 GC",
    rewardGutocoins: 250,
    rewardPackCode: null,
  },
  {
    code: "WEEKLY_RECYCLE_25_DUPS",
    cadence: "WEEKLY",
    title: "Recicla 25 repetidas",
    description: "Recicla 25 cartas duplicadas esta semana en /inventory.",
    target: 25,
    rewardLabel: "1x Pack Especial",
    rewardGutocoins: 0,
    rewardPackCode: "SPECIAL_PACK",
  },
];

function getTodayUtcDateKey(): { dateKey: string; startOfDay: Date } {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const startOfDay = new Date(`${dateKey}T00:00:00.000Z`);
  return { dateKey, startOfDay };
}

function getCurrentUtcWeekKey(): { weekKey: string; startOfWeek: Date } {
  const now = new Date();
  const utcDay = now.getUTCDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday, 0, 0, 0),
  );
  const weekKey = `W-${monday.toISOString().slice(0, 10)}`;
  return { weekKey, startOfWeek: monday };
}

export interface AllMissionsBonusDto {
  code: "ALL_MISSIONS_BONUS";
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string;
  rewardPackCount: number;
  completed: boolean;
  claimed: boolean;
}

const ALL_MISSIONS_BONUS_DEF = {
  code: "ALL_MISSIONS_BONUS" as const,
  title: "Gran Premio · Todas las Misiones",
  description: "Completa las 6 misiones (3 diarias + 3 semanales) para desbloquear este cofre.",
  rewardLabel: "3x Pack División Platino + 250 GC",
  rewardGutocoins: 250,
  rewardPackCode: "PREMIUM_PACK",
  rewardPackCount: 3,
};

async function computeDailyMissionsForUser(userId: string): Promise<{
  dateKey: string;
  weekKey: string;
  missions: DailyMissionDto[];
  allMissionsBonus: AllMissionsBonusDto;
}> {
  const { dateKey, startOfDay } = getTodayUtcDateKey();
  const { weekKey, startOfWeek } = getCurrentUtcWeekKey();
  const db = getDb();

  const [
    packsRow,
    recycleRow,
    tradesRow,
    weeklyPacksRow,
    weeklyTradesRow,
    weeklyRecycleRow,
    claimedRows,
  ] = await Promise.all([
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.packOpenings)
        .where(
          and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfDay)),
        ),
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
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.packOpenings)
        .where(
          and(
            eq(schema.packOpenings.userId, userId),
            gte(schema.packOpenings.openedAt, startOfWeek),
          ),
        ),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.trades)
        .where(
          and(
            or(eq(schema.trades.initiatorUserId, userId), eq(schema.trades.recipientUserId, userId)),
            eq(schema.trades.status, "ACCEPTED"),
            gte(schema.trades.resolvedAt, startOfWeek),
          ),
        ),
      db
        .select({ total: sql<number>`COALESCE(SUM(ABS(${schema.inventoryMovements.delta})), 0)::int` })
        .from(schema.inventoryMovements)
        .where(
          and(
            eq(schema.inventoryMovements.userId, userId),
            inArray(schema.inventoryMovements.movementType, ["DUPLICATE_RECYCLE", "CRAFT_CONSUME"]),
            gte(schema.inventoryMovements.createdAt, startOfWeek),
          ),
        ),
      db
        .select({
          missionCode: schema.userDailyMissionClaims.missionCode,
          missionDate: schema.userDailyMissionClaims.missionDate,
        })
        .from(schema.userDailyMissionClaims)
        .where(
          and(
            eq(schema.userDailyMissionClaims.userId, userId),
            inArray(schema.userDailyMissionClaims.missionDate, [dateKey, weekKey]),
          ),
        ),
    ]);

  const progressByCode: Record<DailyMissionDto["code"], number> = {
    OPEN_3_PACKS: packsRow[0]?.count ?? 0,
    RECYCLE_5_DUPS: recycleRow[0]?.total ?? 0,
    COMPLETE_1_TRADE: tradesRow[0]?.count ?? 0,
    WEEKLY_OPEN_15_PACKS: weeklyPacksRow[0]?.count ?? 0,
    WEEKLY_COMPLETE_5_TRADES: weeklyTradesRow[0]?.count ?? 0,
    WEEKLY_RECYCLE_25_DUPS: weeklyRecycleRow[0]?.total ?? 0,
  };
  const claimedSet = new Set(claimedRows.map((r) => `${r.missionDate}:${r.missionCode}`));

  const missions: DailyMissionDto[] = MISSION_DEFS.map((def) => {
    const progress = Math.min(def.target, progressByCode[def.code] ?? 0);
    const periodKey = def.cadence === "WEEKLY" ? weekKey : dateKey;
    return {
      ...def,
      progress,
      completed: progress >= def.target,
      claimed: claimedSet.has(`${periodKey}:${def.code}`),
    };
  });

  const completedCount = missions.filter((m) => m.completed).length;
  const allMissionsBonus: AllMissionsBonusDto = {
    ...ALL_MISSIONS_BONUS_DEF,
    progress: completedCount,
    target: missions.length,
    completed: completedCount >= missions.length,
    claimed: claimedSet.has(`${weekKey}:${ALL_MISSIONS_BONUS_DEF.code}`),
  };

  return { dateKey, weekKey, missions, allMissionsBonus };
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
  missionCode: z.enum([
    "OPEN_3_PACKS",
    "RECYCLE_5_DUPS",
    "COMPLETE_1_TRADE",
    "WEEKLY_OPEN_15_PACKS",
    "WEEKLY_COMPLETE_5_TRADES",
    "WEEKLY_RECYCLE_25_DUPS",
    "ALL_MISSIONS_BONUS",
  ]),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`daily-mission-claim:${auth.user.id}`);

    const body = claimSchema.parse(await request.json());
    const { dateKey, weekKey, missions, allMissionsBonus } = await computeDailyMissionsForUser(
      auth.user.id,
    );

    const isGrandBonus = body.missionCode === "ALL_MISSIONS_BONUS";
    const targetMission = isGrandBonus
      ? null
      : missions.find((m) => m.code === body.missionCode) ?? null;

    if (!isGrandBonus && !targetMission) {
      throw new ValidationError("Misión no encontrada.");
    }

    const completed = isGrandBonus ? allMissionsBonus.completed : targetMission!.completed;
    const claimed = isGrandBonus ? allMissionsBonus.claimed : targetMission!.claimed;
    const title = isGrandBonus ? allMissionsBonus.title : targetMission!.title;
    const rewardLabel = isGrandBonus ? allMissionsBonus.rewardLabel : targetMission!.rewardLabel;
    const rewardGutocoins = isGrandBonus
      ? allMissionsBonus.rewardGutocoins
      : targetMission!.rewardGutocoins;
    const rewardPackCode = isGrandBonus
      ? allMissionsBonus.rewardPackCode
      : targetMission!.rewardPackCode;
    const rewardPackCount = isGrandBonus ? allMissionsBonus.rewardPackCount : rewardPackCode ? 1 : 0;
    const periodKey =
      isGrandBonus || targetMission!.cadence === "WEEKLY" ? weekKey : dateKey;
    const cadenceLabel = isGrandBonus
      ? "Gran Premio Misiones"
      : targetMission!.cadence === "WEEKLY"
        ? "Misión semanal"
        : "Misión diaria";

    if (!completed) {
      throw new ValidationError(
        isGrandBonus
          ? "Completa las 6 misiones primero para reclamar el Gran Premio."
          : "Aún no has completado esta misión.",
      );
    }
    if (claimed) {
      throw new ConflictError("Ya has reclamado esta recompensa.");
    }

    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.insert(schema.userDailyMissionClaims).values({
        userId: auth.user.id,
        missionDate: periodKey,
        missionCode: body.missionCode,
        rewardGutocoins,
        rewardPackCode,
      });

      if (rewardGutocoins > 0) {
        const walletRows = await tx
          .select({ id: schema.walletAccounts.id, balance: schema.walletAccounts.balance })
          .from(schema.walletAccounts)
          .where(eq(schema.walletAccounts.userId, auth.user.id))
          .limit(1);

        if (walletRows[0]) {
          const nextBalance = walletRows[0].balance + rewardGutocoins;
          await tx
            .update(schema.walletAccounts)
            .set({
              balance: nextBalance,
              lifetimeEarned: sql`${schema.walletAccounts.lifetimeEarned} + ${rewardGutocoins}`,
              updatedAt: new Date(),
            })
            .where(eq(schema.walletAccounts.id, walletRows[0].id));

          await tx.insert(schema.walletTransactions).values({
            walletAccountId: walletRows[0].id,
            userId: auth.user.id,
            amount: rewardGutocoins,
            balanceAfter: nextBalance,
            txType: "DAILY_BONUS",
            reason: `${cadenceLabel}: ${title}`,
            referenceType: "DAILY_MISSION",
            idempotencyKey: `mission:${auth.user.id}:${periodKey}:${body.missionCode}`,
          });
        }
      }

      if (rewardPackCode && rewardPackCount > 0) {
        const voucherRows = Array.from({ length: rewardPackCount }, () => ({
          userId: auth.user.id,
          voucherType: "ADMIN_GIFT",
          label: `${cadenceLabel} · ${title}`,
          allowedPackCodes: [rewardPackCode],
          source: "EVENT",
          idempotencyKey: `mission-pack:${auth.user.id}:${periodKey}:${body.missionCode}:${randomUUID()}`,
        }));
        await tx.insert(schema.userPackVouchers).values(voucherRows);
      }
    });

    const updated = await computeDailyMissionsForUser(auth.user.id);
    return apiOk(
      { ...updated, claimedCode: body.missionCode, rewardLabel },
      { status: 201, requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
