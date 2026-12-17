import { type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { sha256Hex } from "@/lib/security/crypto";
import { assertSameOrigin } from "@/lib/security/csrf";
import { buildSessionCookieOptions } from "@/modules/auth/application/auth.service";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const env = getServerEnv();
    const rawToken = request.cookies.get(env.SESSION_COOKIE_NAME)?.value;

    if (rawToken) {
      await authRepository.revokeSessionByTokenHash(sha256Hex(rawToken));
    }

    const response = apiOk({ loggedOut: true }, { requestId: getRequestId(request) });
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
