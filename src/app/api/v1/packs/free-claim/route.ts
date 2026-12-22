import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { assertSiteAvailableForPackAction } from "@/lib/site-config/maintenance";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { claimFreeCooldownPackService } from "@/modules/packs/application/packs.service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    await assertSiteAvailableForPackAction(isAdmin(auth.user));
    mutationRateLimiter.consume(`pack-free-claim:${auth.user.id}`);

    const opening = await claimFreeCooldownPackService({
      userId: auth.user.id,
      rawIdempotencyKey: request.headers.get("idempotency-key"),
    });

    return apiOk(opening, {
      status: opening.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
