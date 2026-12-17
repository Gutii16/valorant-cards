import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { computeLevelFromXp } from "@/modules/users/domain/level";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const xpProgress = computeLevelFromXp(auth.user.xp);

    return apiOk(
      {
        user: {
          id: auth.user.id,
          twitchId: auth.user.twitchId,
          username: auth.user.username,
          displayName: auth.user.displayName,
          avatarUrl: auth.user.avatarUrl,
          bio: auth.user.bio,
          isProfilePublic: auth.user.isProfilePublic,
          level: auth.user.level,
          xp: auth.user.xp,
          xpProgress,
          roles: auth.user.roles,
          createdAt: auth.user.createdAt.toISOString(),
        },
        wallet: {
          currency: "GUTOCOINS",
          balance: auth.walletBalance,
        },
        stats: {
          ...auth.stats,
          albumCompletionPct: Number((auth.stats.albumCompletionBps / 100).toFixed(2)),
        },
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
