import { gte, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getOverlaySettings } from "@/app/api/v1/overlay/events/route";
import { getDb, schema } from "@/lib/db/client";
import { UnauthorizedError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { timingSafeEqualStrings } from "@/lib/security/crypto";

export async function GET(request: NextRequest) {
  try {
    const providedToken = request.nextUrl.searchParams.get("token")?.trim() ?? "";
    const { token: configuredToken, config: overlaysConfig } = await getOverlaySettings();

    if (
      !configuredToken ||
      !providedToken ||
      !timingSafeEqualStrings(providedToken, configuredToken)
    ) {
      throw new UnauthorizedError("Token de overlay OBS inválido.");
    }

    const targetParam = request.nextUrl.searchParams.get("target");
    const parsedTarget = targetParam ? Number.parseInt(targetParam, 10) : Number.NaN;
    const target = Number.isFinite(parsedTarget)
      ? Math.max(5, Math.min(1000, parsedTarget))
      : overlaysConfig.goalTarget;
    const rewardLabel =
      request.nextUrl.searchParams.get("reward")?.trim() || overlaysConfig.goalReward;

    if (!overlaysConfig.enabled || !overlaysConfig.goalEnabled) {
      return apiOk(
        {
          enabled: false,
          current: 0,
          target,
          completed: false,
          rewardLabel,
        },
        {
          requestId: getRequestId(request),
          headers: { "Cache-Control": "no-store, max-age=0" },
        },
      );
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    const startOfDay = new Date(`${todayKey}T00:00:00.000Z`);
    const sinceDate = overlaysConfig.goalResetAt
      ? new Date(overlaysConfig.goalResetAt)
      : startOfDay;

    const db = getDb();
    const rows = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.packOpenings)
      .where(gte(schema.packOpenings.openedAt, sinceDate));

    const current = rows[0]?.count ?? 0;

    return apiOk(
      {
        enabled: true,
        current,
        target,
        completed: current >= target,
        rewardLabel,
      },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
