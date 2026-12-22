import { type NextRequest } from "next/server";
import { z } from "zod";
import { ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { assertSiteAvailableForPackAction } from "@/lib/site-config/maintenance";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";

const bulkRedeemLimiter = new SlidingWindowRateLimiter(12, 60_000);

const redeemBulkSchema = z.object({
  voucherIds: z.array(z.string().uuid()).min(1).max(20),
  packCode: z.string().trim().min(2).max(64),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    await assertSiteAvailableForPackAction(isAdmin(auth.user));
    bulkRedeemLimiter.consume(`voucher-bulk:${auth.user.id}`);

    const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw new ValidationError("Cabecera Idempotency-Key obligatoria (8–128 caracteres).");
    }

    const body = redeemBulkSchema.parse(await request.json());

    const result = await packsRepository.redeemVoucherStackAtomically({
      userId: auth.user.id,
      voucherIds: body.voucherIds,
      packCode: body.packCode,
      idempotencyKey,
    });

    return apiOk(result, {
      status: result.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
