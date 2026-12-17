import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import {
  createTradeService,
  listUserTradesService,
} from "@/modules/trades/application/trades.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const trades = await listUserTradesService(auth.user.id, {
      status: request.nextUrl.searchParams.get("status") ?? undefined,
    });
    return apiOk({ trades }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`trade-create:${auth.user.id}`);

    const body: unknown = await request.json();
    const result = await createTradeService(auth.user.id, body);
    return apiOk(result, { status: 201, requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
