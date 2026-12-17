import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv, publicEnv } from "@/lib/env";
import { ForbiddenError } from "@/lib/http/errors";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { extractClientIp } from "@/lib/security/csrf";
import { verifyOAuthTransaction } from "@/lib/security/oauth";
import { authRateLimiter } from "@/lib/security/rate-limit";
import {
  authenticateTwitchUser,
  buildSessionCookieOptions,
} from "@/modules/auth/application/auth.service";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import {
  exchangeTwitchAuthorizationCode,
  fetchTwitchProfile,
} from "@/modules/auth/infrastructure/twitch-oauth.client";

const OAUTH_TX_COOKIE = "vc_oauth_tx";

function clearOAuthCookie(response: NextResponse, isProduction: boolean): void {
  response.cookies.set(OAUTH_TX_COOKIE, "", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api/v1/auth/twitch/callback",
    maxAge: 0,
  });
}

export async function GET(request: NextRequest) {
  const appOrigin = new URL(publicEnv.NEXT_PUBLIC_APP_URL).origin;
  const isProd = process.env.NODE_ENV === "production";

  try {
    const ip = extractClientIp(request) ?? "unknown";
    authRateLimiter.consume(`oauth-callback:${ip}`);

    const env = getServerEnv();
    const oauthError = request.nextUrl.searchParams.get("error");
    if (oauthError) {
      const res = NextResponse.redirect(`${appOrigin}/login?error=twitch_denied`);
      clearOAuthCookie(res, env.NODE_ENV === "production");
      return res;
    }

    const code = request.nextUrl.searchParams.get("code");
    const returnedState = request.nextUrl.searchParams.get("state");
    const rawTxCookie = request.cookies.get(OAUTH_TX_COOKIE)?.value;
    const tx = verifyOAuthTransaction(rawTxCookie, env.SESSION_SECRET);

    if (!code || !returnedState || !tx || !timingSafeEqualStrings(returnedState, tx.state)) {
      const res = NextResponse.redirect(`${appOrigin}/login?error=invalid_state`);
      clearOAuthCookie(res, env.NODE_ENV === "production");
      return res;
    }

    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
      const res = NextResponse.redirect(`${appOrigin}/login?error=twitch_not_configured`);
      clearOAuthCookie(res, env.NODE_ENV === "production");
      return res;
    }

    const { accessToken } = await exchangeTwitchAuthorizationCode({
      clientId: env.TWITCH_CLIENT_ID,
      clientSecret: env.TWITCH_CLIENT_SECRET,
      redirectUri: env.TWITCH_REDIRECT_URI,
      code,
      codeVerifier: tx.codeVerifier,
    });

    const profile = await fetchTwitchProfile({
      accessToken,
      clientId: env.TWITCH_CLIENT_ID,
    });

    const sessionResult = await authenticateTwitchUser(
      {
        profile,
        ipAddress: ip === "unknown" ? null : ip,
        userAgent: request.headers.get("user-agent"),
        sessionSecret: env.SESSION_SECRET,
        sessionTtlDays: env.SESSION_TTL_DAYS,
        initialAdminTwitchIdsCsv: env.INITIAL_ADMIN_TWITCH_IDS,
      },
      authRepository,
    );

    const response = NextResponse.redirect(`${appOrigin}${tx.nextPath}`);
    clearOAuthCookie(response, env.NODE_ENV === "production");
    response.cookies.set(
      env.SESSION_COOKIE_NAME,
      sessionResult.rawSessionToken,
      buildSessionCookieOptions({
        maxAgeSeconds: env.SESSION_TTL_DAYS * 24 * 60 * 60,
        isProduction: env.NODE_ENV === "production",
      }),
    );

    return response;
  } catch (error) {
    console.error("[Twitch OAuth Callback Error]", error);
    const errorParam = error instanceof ForbiddenError ? "account_banned" : "oauth_failed";
    const res = NextResponse.redirect(`${appOrigin}/login?error=${errorParam}`);
    clearOAuthCookie(res, isProd);
    return res;
  }
}
