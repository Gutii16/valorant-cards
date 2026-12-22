import { type NextRequest } from "next/server";
import { z } from "zod";
import { ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";

const sellLimiter = new SlidingWindowRateLimiter(30, 60_000);
const uuidSchema = z.string().uuid("ID de pack inválido.");
const sellBodySchema = z
  .object({
    packCode: z.string().trim().min(1).max(64).optional(),
  })
  .optional();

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
      throw new ValidationError("Identificador de pack inválido.");
    }

    let chosenPackCode: string | undefined;
    try {
      const rawText = await request.text();
      if (rawText.trim().length > 0) {
        const parsedBody = sellBodySchema.parse(JSON.parse(rawText));
        chosenPackCode = parsedBody?.packCode;
      }
    } catch {
      // Allow empty/non-JSON body for backward compatibility
    }

    const result = await packsRepository.sellPackVoucherAtomically({
      userId: auth.user.id,
      voucherId: parsedId.data,
      packCode: chosenPackCode,
    });

    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
