import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { cancelTradeService } from "@/modules/trades/application/trades.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`trade-action:${auth.user.id}`);

    const { id } = await context.params;
    const result = await cancelTradeService(id, auth.user.id);
    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
