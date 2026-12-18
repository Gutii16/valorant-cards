import { type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAdmin } from "@/modules/auth/application/guards";

export interface LiveViewerRowDto {
  visitorIdShort: string;
  userId: string | null;
  username: string | null;
  displayName: string | null;
  currentPath: string;
  lastSeenAt: string;
  secondsAgo: number;
}

export interface AdminLiveAnalyticsDto {
  onlineTotal: number;
  onlineTwitchCount: number;
  onlineAnonymousCount: number;
  totalPageViews: number;
  topPages: Array<{ path: string; count: number }>;
  viewers: LiveViewerRowDto[];
  refreshedAt: string;
}

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin();
    const db = getDb();

    const [viewerRows, metricRows] = await Promise.all([
      db.execute<{
        visitor_id: string;
        user_id: string | null;
        twitch_username: string | null;
        display_name: string | null;
        current_path: string;
        last_seen_at: string | Date;
        seconds_ago: number;
      }>(sql`
        SELECT
          visitor_id,
          user_id,
          twitch_username,
          display_name,
          current_path,
          last_seen_at,
          GREATEST(0, EXTRACT(EPOCH FROM (NOW() - last_seen_at))::int) AS seconds_ago
        FROM public.site_presence
        WHERE last_seen_at >= NOW() - INTERVAL '120 seconds'
        ORDER BY (user_id IS NULL) ASC, last_seen_at DESC
        LIMIT 100
      `),
      db.execute<{ value_bigint: string | number }>(sql`
        SELECT value_bigint FROM public.site_metrics WHERE key = 'total_page_views' LIMIT 1
      `),
    ]);

    const pageCounts = new Map<string, number>();
    let onlineTwitchCount = 0;

    const viewers: LiveViewerRowDto[] = viewerRows.map((row) => {
      if (row.user_id) onlineTwitchCount += 1;
      pageCounts.set(row.current_path, (pageCounts.get(row.current_path) ?? 0) + 1);
      return {
        visitorIdShort: row.visitor_id.slice(0, 8),
        userId: row.user_id,
        username: row.twitch_username,
        displayName: row.display_name,
        currentPath: row.current_path,
        lastSeenAt:
          row.last_seen_at instanceof Date
            ? row.last_seen_at.toISOString()
            : String(row.last_seen_at),
        secondsAgo: Number(row.seconds_ago ?? 0),
      };
    });

    const topPages = Array.from(pageCounts.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const data: AdminLiveAnalyticsDto = {
      onlineTotal: viewers.length,
      onlineTwitchCount,
      onlineAnonymousCount: Math.max(0, viewers.length - onlineTwitchCount),
      totalPageViews: Number(metricRows[0]?.value_bigint ?? 0),
      topPages,
      viewers,
      refreshedAt: new Date().toISOString(),
    };

    return apiOk(data, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
