import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import {
  assertValidBotBearerToken,
  executeBotPackOpening,
} from "@/modules/twitch/application/bot-pack.service";

const botRateLimiter = new SlidingWindowRateLimiter(60, 60_000);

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

    return apiOk(result, {
      status: result.onCooldown || result.opening?.replayed ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
