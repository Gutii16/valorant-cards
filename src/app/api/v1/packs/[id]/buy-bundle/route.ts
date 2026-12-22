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

const bundleLimiter = new SlidingWindowRateLimiter(15, 60_000);

const buyBundleSchema = z.object({
  quantity: z.union([z.literal(5), z.literal(10)]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    await assertSiteAvailableForPackAction(isAdmin(auth.user));
    bundleLimiter.consume(`pack-bundle:${auth.user.id}`);

    const idempotencyKey = request.headers.get("idempotency-key")?.trim() ?? "";
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw new ValidationError("Cabecera Idempotency-Key obligatoria (8–128 caracteres).");
    }

    const body = buyBundleSchema.parse(await request.json());
    const { id: packId } = await context.params;

    const result = await packsRepository.buyPackBundleAtomically({
      userId: auth.user.id,
      packId,
      quantity: body.quantity,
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
