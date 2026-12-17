import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { idempotencyKeySchema } from "@/modules/economy/application/economy.service";
import { recycleDuplicatesSchema } from "@/modules/inventory/domain/types";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`inventory-recycle:${auth.user.id}`);

    const idempotencyKey = idempotencyKeySchema.parse(request.headers.get("idempotency-key"));
    const input = recycleDuplicatesSchema.parse(await request.json());

    const result = await inventoryRepository.recycleDuplicatesAtomically({
      userId: auth.user.id,
      input,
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
