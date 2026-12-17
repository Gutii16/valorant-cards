import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { syncUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
import { requireApiAuth } from "@/modules/auth/application/guards";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    const result = await syncUserAchievements(auth.user.id);
    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
