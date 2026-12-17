import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { claimEventRewardService } from "@/modules/events/application/events.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`event-claim:${auth.user.id}`);

    const { id } = await context.params;
    const body: unknown = await request.json();
    const result = await claimEventRewardService({
      userId: auth.user.id,
      eventIdOrSlug: id,
      rawBody: body,
      rawIdempotencyKey: request.headers.get("idempotency-key"),
    });

    return apiOk(result, {
      status: result.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
