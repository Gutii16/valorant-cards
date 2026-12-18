import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";
import { processWatchTimeRewards } from "@/modules/twitch/application/watch-time.service";

const watchTimeLimiter = new SlidingWindowRateLimiter(12, 60_000);

/**
 * Server-to-server endpoint triggered by twitch-bot every 30 minutes while watching the stream.
 * Verifies via Twitch Helix that the broadcaster is LIVE, then idempotently awards +25 GC
 * to every registered viewer currently present in chat.
 */
export async function POST(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );
    watchTimeLimiter.consume("bot-watch-time");

    const body: unknown = await request.json();
    const result = await processWatchTimeRewards(body);
    return apiOk(result, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
