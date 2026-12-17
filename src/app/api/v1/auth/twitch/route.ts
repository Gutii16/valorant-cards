import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv, publicEnv } from "@/lib/env";
import { apiError } from "@/lib/http/response";
import { generateOpaqueToken } from "@/lib/security/crypto";
import { extractClientIp } from "@/lib/security/csrf";
import {
  generatePkcePair,
  sanitizeRelativeRedirect,
  signOAuthTransaction,
} from "@/lib/security/oauth";
import { authRateLimiter } from "@/lib/security/rate-limit";
import { buildTwitchAuthorizeUrl } from "@/modules/auth/infrastructure/twitch-oauth.client";

const OAUTH_TX_COOKIE = "vc_oauth_tx";
const OAUTH_TX_TTL_SECONDS = 600;

export async function GET(request: NextRequest) {
  try {
    const ip = extractClientIp(request) ?? "unknown";
    authRateLimiter.consume(`oauth-start:${ip}`);

    const env = getServerEnv();
    const appOrigin = new URL(publicEnv.NEXT_PUBLIC_APP_URL).origin;

    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
      return NextResponse.redirect(`${appOrigin}/login?error=twitch_not_configured`);
    }

    const nextPath = sanitizeRelativeRedirect(request.nextUrl.searchParams.get("next"), "/album");
    const state = generateOpaqueToken(24);
    const { codeVerifier, codeChallenge } = generatePkcePair();

    const signedTx = signOAuthTransaction(
      {
        state,
        codeVerifier,
        nextPath,
        exp: Date.now() + OAUTH_TX_TTL_SECONDS * 1000,
      },
      env.SESSION_SECRET,
    );

    const authorizeUrl = buildTwitchAuthorizeUrl({
      clientId: env.TWITCH_CLIENT_ID,
      redirectUri: env.TWITCH_REDIRECT_URI,
      state,
      codeChallenge,
    });

    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(OAUTH_TX_COOKIE, signedTx, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/v1/auth/twitch/callback",
      maxAge: OAUTH_TX_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    return apiError(error, request);
  }
}
