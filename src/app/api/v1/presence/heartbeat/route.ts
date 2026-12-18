import { type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { isAdmin as checkIsAdmin } from "@/modules/auth/domain/types";

const heartbeatLimiter = new SlidingWindowRateLimiter(30, 60_000);

const heartbeatSchema = z.object({
  visitorId: z.string().trim().min(8).max(64),
  path: z.string().trim().min(1).max(120).default("/"),
  isPageView: z.boolean().default(false),
  clicksDelta: z.number().int().min(0).max(200).default(0),
});

export interface LivePresenceStatsDto {
  onlineTotal: number;
  onlineTwitchCount: number;
  onlineTwitchUsers: string[];
  isAdmin: boolean;
  totalPageViews: number | null;
  totalClicks: number | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = heartbeatSchema.parse(await request.json());
    heartbeatLimiter.consume(`presence:${body.visitorId}`);

    const auth = await getCurrentAuthContext().catch(() => null);
    const db = getDb();

    const userId = auth?.user.id ?? null;
    const isAdmin = Boolean(auth && checkIsAdmin(auth.user));
    const twitchUsername = auth?.user.username ?? null;
    const displayName = auth?.user.displayName ?? null;

    await db.execute(sql`
      INSERT INTO public.site_presence (visitor_id, user_id, twitch_username, display_name, current_path, last_seen_at)
      VALUES (${body.visitorId}, ${userId}::uuid, ${twitchUsername}, ${displayName}, ${body.path}, NOW())
      ON CONFLICT (visitor_id) DO UPDATE
      SET user_id = EXCLUDED.user_id,
          twitch_username = EXCLUDED.twitch_username,
          display_name = EXCLUDED.display_name,
          current_path = EXCLUDED.current_path,
          last_seen_at = NOW()
    `);

    if (body.isPageView) {
      await db.execute(sql`
        INSERT INTO public.site_metrics (key, value_bigint, updated_at)
        VALUES ('total_page_views', 1, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value_bigint = public.site_metrics.value_bigint + 1,
            updated_at = NOW()
      `);
    }

    if (body.clicksDelta > 0) {
      await db.execute(sql`
        INSERT INTO public.site_metrics (key, value_bigint, updated_at)
        VALUES ('total_clicks', ${body.clicksDelta}, NOW())
        ON CONFLICT (key) DO UPDATE
        SET value_bigint = public.site_metrics.value_bigint + ${body.clicksDelta},
            updated_at = NOW()
      `);
    }

    // Periodically prune stale sessions older than 10 minutes
    await db.execute(sql`
      DELETE FROM public.site_presence WHERE last_seen_at < NOW() - INTERVAL '10 minutes'
    `);

    const [presenceRows, metricRows] = await Promise.all([
      db.execute<{
        online_total: number;
        online_twitch: number;
        twitch_names: string[] | null;
      }>(sql`
        SELECT
          COUNT(*)::int AS online_total,
          COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL)::int AS online_twitch,
          ARRAY_REMOVE(ARRAY_AGG(DISTINCT display_name) FILTER (WHERE display_name IS NOT NULL), NULL) AS twitch_names
        FROM public.site_presence
        WHERE last_seen_at >= NOW() - INTERVAL '95 seconds'
      `),
      isAdmin
        ? db.execute<{ key: string; value_bigint: string | number }>(sql`
            SELECT key, value_bigint FROM public.site_metrics WHERE key IN ('total_page_views', 'total_clicks')
          `)
        : Promise.resolve([]),
    ]);

    const pRow = presenceRows[0];
    const metricsMap = new Map(metricRows.map((r) => [r.key, Number(r.value_bigint ?? 0)]));

    const data: LivePresenceStatsDto = {
      onlineTotal: Math.max(1, pRow?.online_total ?? 1),
      onlineTwitchCount: pRow?.online_twitch ?? 0,
      onlineTwitchUsers: (pRow?.twitch_names ?? []).slice(0, 6),
      isAdmin,
      totalPageViews: isAdmin ? (metricsMap.get("total_page_views") ?? 0) : null,
      totalClicks: isAdmin ? (metricsMap.get("total_clicks") ?? 0) : null,
    };

    return apiOk(data, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
