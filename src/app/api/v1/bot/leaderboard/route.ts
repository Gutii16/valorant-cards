import { type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";

/**
 * Server-to-server endpoint for Twitch chat bot (!top).
 * Returns top collectors and a concise, scannable Twitch chat summary.
 */
export async function GET(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const metricParam = request.nextUrl.searchParams.get("metric") ?? "unique_cards";
    const limitParam = Math.min(10, Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? 5) || 5));

    const board = await getLeaderboardService({
      metric: metricParam,
      page: 1,
      pageSize: limitParam,
    });

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");

    const medals = ["🥇", "🥈", "🥉"];
    const summaryParts = board.entries.map((entry, idx) => {
      const prefix = medals[idx] ?? `#${entry.rank}`;
      return `${prefix} ${entry.displayName} (${entry.uniqueCardsCount} · ${entry.albumCompletionPct}%)`;
    });

    const chatMessage =
      summaryParts.length === 0
        ? `🏆 Aún no hay coleccionistas en el ranking. ¡Sé el primero con !pack → ${cleanHost}/leaderboard`
        : `🏆 Top GutaCrew: ${summaryParts.join(" · ")} → ${cleanHost}/leaderboard`;

    return apiOk(
      {
        metric: board.metric,
        entries: board.entries,
        chatMessage: chatMessage.length > 460 ? `${chatMessage.slice(0, 457)}...` : chatMessage,
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
