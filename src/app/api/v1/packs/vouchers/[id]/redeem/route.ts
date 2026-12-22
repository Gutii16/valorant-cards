import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { assertSiteAvailableForPackAction } from "@/lib/site-config/maintenance";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { redeemPackVoucherService } from "@/modules/packs/application/packs.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    await assertSiteAvailableForPackAction(isAdmin(auth.user));
    mutationRateLimiter.consume(`pack-voucher-redeem:${auth.user.id}`);

    const { id } = await context.params;
    const body: unknown = await request.json();

    const opening = await redeemPackVoucherService({
      userId: auth.user.id,
      voucherId: id,
      rawBody: body,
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
