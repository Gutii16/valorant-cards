import { type NextRequest } from "next/server";
import { z } from "zod";
import { ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";

const sellLimiter = new SlidingWindowRateLimiter(30, 60_000);
const uuidSchema = z.string().uuid("ID de sobre inválido.");

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    sellLimiter.consume(`voucher-sell:${auth.user.id}`);

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      throw new ValidationError("Identificador de sobre inválido.");
    }

    const result = await packsRepository.sellPackVoucherAtomically({
      userId: auth.user.id,
      voucherId: parsedId.data,
    });

    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
