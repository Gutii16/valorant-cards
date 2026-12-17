import { z } from "zod";
import { AppError } from "@/lib/http/errors";
import type { TwitchUserProfile } from "@/modules/auth/domain/types";

const TWITCH_AUTHORIZE_URL = "https://id.twitch.tv/oauth2/authorize";
const TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const TWITCH_HELIX_USERS_URL = "https://api.twitch.tv/helix/users";

const twitchTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().int().positive(),
  token_type: z.string(),
});

const twitchUsersResponseSchema = z.object({
  data: z
    .array(
      z.object({
        id: z.string().min(1),
        login: z.string().min(1),
        display_name: z.string().min(1),
        profile_image_url: z.string().optional().default(""),
      }),
    )
    .min(1),
});

export function buildTwitchAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(TWITCH_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Minimal scopes: Helix /users returns id, login, display_name, profile_image_url without email PII.
  return url.toString();
}

export async function exchangeTwitchAuthorizationCode(params: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
  codeVerifier: string;
}): Promise<{ accessToken: string }> {
  const body = new URLSearchParams({
    client_id: params.clientId,
    client_secret: params.clientSecret,
    code: params.code,
    grant_type: "authorization_code",
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });

  const response = await fetch(TWITCH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new AppError(
      "Failed to exchange Twitch authorization code",
      "UNAUTHORIZED",
      401,
    );
  }

  const parsed = twitchTokenResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AppError("Invalid response from Twitch OAuth token endpoint", "INTERNAL_ERROR", 502);
  }

  return { accessToken: parsed.data.access_token };
}

export async function fetchTwitchProfile(params: {
  accessToken: string;
  clientId: string;
}): Promise<TwitchUserProfile> {
  const response = await fetch(TWITCH_HELIX_USERS_URL, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Client-Id": params.clientId,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new AppError("Failed to fetch authenticated Twitch profile", "UNAUTHORIZED", 401);
  }

  const parsed = twitchUsersResponseSchema.safeParse(await response.json());
  if (!parsed.success || !parsed.data.data[0]) {
    throw new AppError("Invalid user profile returned by Twitch Helix", "INTERNAL_ERROR", 502);
  }

  const rawUser = parsed.data.data[0];
  return {
    twitchId: rawUser.id,
    username: rawUser.login.toLowerCase(),
    displayName: rawUser.display_name,
    avatarUrl: rawUser.profile_image_url ? rawUser.profile_image_url : null,
  };
}
