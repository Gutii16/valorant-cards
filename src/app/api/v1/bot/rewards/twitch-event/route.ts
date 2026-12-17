import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";
import { executeBotTwitchRewardEvent } from "@/modules/twitch/application/bot-rewards.service";

const botRewardsRateLimiter = new SlidingWindowRateLimiter(120, 60_000);

/**
 * Server-to-server endpoint for Streamer.bot Twitch Sub / Resub / SubGift / 500+ Bits Cheer rewards.
 * Authenticated strictly via Authorization: Bearer <TWITCH_BOT_API_KEY>.
 */
export async function POST(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const body: unknown = await request.json();
    const key =
      body && typeof body === "object" && "twitchId" in body
        ? String((body as { twitchId?: unknown }).twitchId ?? "unknown")
        : "unknown";
    botRewardsRateLimiter.consume(`bot-reward:${key}`);

    const result = await executeBotTwitchRewardEvent(body);

    return apiOk(result, {
      status: result.duplicate ? 200 : 201,
      requestId: getRequestId(request),
    });
  } catch (error) {
    return apiError(error, request);
  }
}
