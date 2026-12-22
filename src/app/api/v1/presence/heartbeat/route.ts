import { type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";

const heartbeatLimiter = new SlidingWindowRateLimiter(30, 60_000);

const heartbeatSchema = z.object({
  visitorId: z.string().trim().min(8).max(64),
  path: z.string().trim().min(1).max(120).default("/"),
  isPageView: z.boolean().default(false),
});

export interface LivePresenceStatsDto {
  onlineTotal: number;
  totalPageViews: number;
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = heartbeatSchema.parse(await request.json());
    heartbeatLimiter.consume(`presence:${body.visitorId}`);

    const auth = await getCurrentAuthContext().catch(() => null);
    const db = getDb();

    const userId = auth?.user.id ?? null;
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

    // Periodically prune stale sessions older than 10 minutes
    await db.execute(sql`
      DELETE FROM public.site_presence WHERE last_seen_at < NOW() - INTERVAL '10 minutes'
    `);

    const [presenceRows, metricRows] = await Promise.all([
      db.execute<{ online_total: number }>(sql`
        SELECT COUNT(*)::int AS online_total
        FROM public.site_presence
        WHERE last_seen_at >= NOW() - INTERVAL '95 seconds'
      `),
      db.execute<{ value_bigint: string | number }>(sql`
        SELECT value_bigint FROM public.site_metrics WHERE key = 'total_page_views' LIMIT 1
      `),
    ]);

    const data: LivePresenceStatsDto = {
      onlineTotal: Math.max(1, presenceRows[0]?.online_total ?? 1),
      totalPageViews: Number(metricRows[0]?.value_bigint ?? 0),
    };

    return apiOk(data, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
