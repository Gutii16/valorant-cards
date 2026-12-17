import { ForbiddenError } from "@/lib/http/errors";
import { generateOpaqueToken, hashIpAddress, sha256Hex } from "@/lib/security/crypto";
import type { TwitchUserProfile } from "@/modules/auth/domain/types";
import type { AuthRepository } from "@/modules/auth/infrastructure/auth.repository";

export function parseInitialAdminTwitchIds(csv: string): Set<string> {
  return new Set(
    csv
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );
}

export function buildSessionCookieOptions(params: {
  maxAgeSeconds: number;
  isProduction: boolean;
}) {
  return {
    httpOnly: true,
    secure: params.isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: params.maxAgeSeconds,
  };
}

export async function authenticateTwitchUser(
  params: {
    profile: TwitchUserProfile;
    ipAddress: string | null;
    userAgent: string | null;
    sessionSecret: string;
    sessionTtlDays: number;
    initialAdminTwitchIdsCsv: string;
  },
  repo: AuthRepository,
): Promise<{
  userId: string;
  sessionId: string;
  rawSessionToken: string;
  expiresAt: Date;
  isNewUser: boolean;
}> {
  const adminIds = parseInitialAdminTwitchIds(params.initialAdminTwitchIdsCsv);
  const grantAdminRole = adminIds.has(params.profile.twitchId);
  const welcomeBonusGutocoins = await repo.getWelcomeBonusGutocoins();

  const userResult = await repo.upsertUserByTwitchId(params.profile, {
    grantAdminRole,
    welcomeBonusGutocoins,
  });

  if (userResult.isBanned) {
    throw new ForbiddenError("Esta cuenta ha sido suspendida por la administración.");
  }

  const rawSessionToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawSessionToken);
  const expiresAt = new Date(Date.now() + params.sessionTtlDays * 24 * 60 * 60 * 1000);
  const ipHash = hashIpAddress(params.ipAddress, params.sessionSecret);

  const session = await repo.createSession({
    userId: userResult.userId,
    tokenHash,
    ipHash,
    userAgent: params.userAgent,
    expiresAt,
  });

  return {
    userId: userResult.userId,
    sessionId: session.id,
    rawSessionToken,
    expiresAt,
    isNewUser: userResult.isNewUser,
  };
}
