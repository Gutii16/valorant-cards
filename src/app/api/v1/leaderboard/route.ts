import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const result = await getLeaderboardService({
      metric: sp.get("metric") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    return apiOk(
      { metric: result.metric, entries: result.entries },
      {
        requestId: getRequestId(request),
        pagination: result.pagination,
        headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
