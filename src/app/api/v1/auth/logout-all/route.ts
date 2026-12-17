import { type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { buildSessionCookieOptions } from "@/modules/auth/application/auth.service";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    const env = getServerEnv();

    const revokedCount = await authRepository.revokeAllSessionsForUser(auth.user.id);

    const response = apiOk(
      { loggedOutAll: true, revokedSessions: revokedCount },
      { requestId: getRequestId(request) },
    );
    response.cookies.set(
      env.SESSION_COOKIE_NAME,
      "",
      buildSessionCookieOptions({
        maxAgeSeconds: 0,
        isProduction: env.NODE_ENV === "production",
      }),
    );

    return response;
  } catch (error) {
    return apiError(error, request);
  }
}
