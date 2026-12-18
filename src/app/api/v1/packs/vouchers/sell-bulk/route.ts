import { type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";

const bulkSellLimiter = new SlidingWindowRateLimiter(20, 60_000);

const sellBulkSchema = z.object({
  voucherIds: z.array(z.string().uuid("ID de pack inválido.")).min(1).max(50),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    bulkSellLimiter.consume(`voucher-sell-bulk:${auth.user.id}`);

    const body = sellBulkSchema.parse(await request.json());

    const result = await packsRepository.sellVoucherStackAtomically({
      userId: auth.user.id,
      voucherIds: body.voucherIds,
    });

    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
