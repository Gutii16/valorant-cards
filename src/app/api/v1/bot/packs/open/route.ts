import { type NextRequest } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import {
  assertValidBotBearerToken,
  executeBotPackOpening,
} from "@/modules/twitch/application/bot-pack.service";

import {
  COMMUNITY_BADGES,
  parseCommunityBadges,
  serializeCommunityBadges,
} from "@/components/users/community-badge";

const botRateLimiter = new SlidingWindowRateLimiter(60, 60_000);
const VALID_BADGES = new Set<string>(COMMUNITY_BADGES);

/**
 * Server-to-server endpoint for Twitch chat bots (!pack).
 * Authenticated strictly via Authorization: Bearer <TWITCH_BOT_API_KEY>.
 * Updates the user's real album, inventory, Gutocoins ledger, and stats atomically.
 */
export async function POST(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const body: unknown = await request.json();
    const twitchIdForRateLimit =
      body && typeof body === "object" && "twitchId" in body
        ? String((body as { twitchId?: unknown }).twitchId ?? "unknown")
        : "unknown";
    botRateLimiter.consume(`bot-pack:${twitchIdForRateLimit}`);

    const result = await executeBotPackOpening({
      rawBody: body,
      headerIdempotencyKey: request.headers.get("idempotency-key"),
    });

    // Sync Twitch community badges (supports multi-badges like "VIP,SUBSCRIBER" or "MOD,SUBSCRIBER")
    if (
      body &&
      typeof body === "object" &&
      "communityBadge" in body &&
      typeof (body as { communityBadge?: unknown }).communityBadge === "string"
    ) {
      const rawBadge = (body as { communityBadge: string }).communityBadge.trim().toUpperCase();
      const hasValidToken = rawBadge
        .split(/[,+|/\s]+/)
        .some((token) => VALID_BADGES.has(token.trim()));
      if (hasValidToken && twitchIdForRateLimit !== "unknown") {
        const normalized = serializeCommunityBadges(parseCommunityBadges(rawBadge));
        void getDb()
          .update(schema.users)
          .set({ communityBadge: normalized })
          .where(
            and(
              eq(schema.users.twitchId, twitchIdForRateLimit),
              ne(schema.users.communityBadge, "BROADCASTER"),
            ),
          )
          .catch(() => undefined);
      }
    }

    return apiOk(result, {
      status: result.onCooldown || result.opening?.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
