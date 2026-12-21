import { type NextRequest } from "next/server";
import { ForbiddenError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { getMaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { claimDailyBonusService } from "@/modules/economy/application/economy.service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`daily-claim:${auth.user.id}`);

    const maintenance = await getMaintenanceModeConfig();
    if (maintenance.enabled && !isAdmin(auth.user)) {
      throw new ForbiddenError(
        maintenance.reason === "STREAM_OFFLINE"
          ? "El bono diario solo se puede reclamar mientras @gutaardo16_ está en directo en Twitch."
          : "La plataforma está en mantenimiento en este momento.",
      );
    }

    const idempotencyKey = request.headers.get("idempotency-key");
    const result = await claimDailyBonusService(auth.user.id, idempotencyKey);

    return apiOk(result, {
      status: result.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
