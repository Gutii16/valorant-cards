import { and, desc, eq, gt, ilike, ne, or, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";

export interface TradePartnerSummaryDto {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  uniqueCardsCount: number;
  totalCardsCount: number;
}

/**
 * Lists active collectors who own at least 1 card so users can visually pick a trade partner
 * without guessing exact Twitch usernames.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const rawSearch = (request.nextUrl.searchParams.get("search") ?? "")
      .trim()
      .replace(/^@/, "")
      .slice(0, 60);

    const db = getDb();
    const conditions = [
      eq(schema.users.isBanned, false),
      ne(schema.users.id, auth.user.id),
      gt(schema.userStats.uniqueCardsCount, 0),
      sql`NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = ${schema.users.id} AND ur.role = 'ADMIN')`,
    ];

    if (rawSearch.length > 0) {
      const pattern = `%${rawSearch}%`;
      conditions.push(
        or(ilike(schema.users.username, pattern), ilike(schema.users.displayName, pattern))!,
      );
    }

    const rows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
        uniqueCardsCount: schema.userStats.uniqueCardsCount,
        totalCardsCount: schema.userStats.totalCardsCount,
      })
      .from(schema.users)
      .innerJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .where(and(...conditions))
      .orderBy(desc(schema.userStats.uniqueCardsCount))
      .limit(24);

    return apiOk(
      { partners: rows satisfies TradePartnerSummaryDto[] },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
