import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { ConflictError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import {
  ALL_MISSIONS_BONUS_DEF,
  computeDailyMissionsForUser,
  type AllMissionsBonusDto,
  type DailyMissionDto,
} from "@/modules/missions/application/daily-missions.service";

export type { AllMissionsBonusDto, DailyMissionDto };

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
