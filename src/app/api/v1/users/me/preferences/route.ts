import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { updateOwnPreferences } from "@/modules/users/application/profile.service";

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`prefs:${auth.user.id}`);

    const body: unknown = await request.json();
    const updated = await updateOwnPreferences(auth.user.id, body);

    return apiOk({ preferences: updated }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
