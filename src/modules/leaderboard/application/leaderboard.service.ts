import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import {
  leaderboardQuerySchema,
  type LeaderboardEntryDto,
  type LeaderboardQuery,
} from "@/modules/leaderboard/domain/types";

export async function getLeaderboardService(rawParams: Record<string, unknown>): Promise<{
  metric: LeaderboardQuery["metric"];
  entries: LeaderboardEntryDto[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const query = leaderboardQuerySchema.parse(rawParams);
  const db = getDb();
  const offset = (query.page - 1) * query.pageSize;

  const orderBy =
    query.metric === "completion_pct"
      ? [desc(schema.userStats.albumCompletionBps), desc(schema.userStats.uniqueCardsCount)]
      : query.metric === "legendaries"
        ? [desc(schema.userStats.legendaryCardsCount), desc(schema.userStats.uniqueCardsCount)]
        : query.metric === "completed_collections"
          ? [desc(schema.userStats.completedCollectionsCount), desc(schema.userStats.albumCompletionBps)]
          : query.metric === "level"
            ? [desc(schema.users.level), desc(schema.users.xp)]
            : [desc(schema.userStats.uniqueCardsCount), desc(schema.users.xp)];

  const publicParticipantCondition = and(
    eq(schema.users.isBanned, false),
    sql`NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = ${schema.users.id} AND ur.role = 'ADMIN')`,
  );

  const [countRows, rows] = await Promise.all([
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.users)
      .where(publicParticipantCondition),
    db
      .select({
        userId: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
        communityBadge: schema.users.communityBadge,
        isProfilePublic: schema.users.isProfilePublic,
        level: schema.users.level,
        xp: schema.users.xp,
        uniqueCardsCount: schema.userStats.uniqueCardsCount,
        totalCardsCount: schema.userStats.totalCardsCount,
        legendaryCardsCount: schema.userStats.legendaryCardsCount,
        completedCollectionsCount: schema.userStats.completedCollectionsCount,
        packsOpenedCount: schema.userStats.packsOpenedCount,
        albumCompletionBps: schema.userStats.albumCompletionBps,
      })
      .from(schema.users)
      .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .where(publicParticipantCondition)
      .orderBy(...orderBy, asc(schema.users.createdAt))
      .limit(query.pageSize)
      .offset(offset),
  ]);

  const total = countRows[0]?.count ?? 0;

  return {
    metric: query.metric,
    entries: rows.map((row, idx) => ({
      rank: offset + idx + 1,
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      communityBadge: row.communityBadge,
      isProfilePublic: row.isProfilePublic,
      level: row.level,
      xp: row.xp,
      uniqueCardsCount: row.uniqueCardsCount ?? 0,
      totalCardsCount: row.totalCardsCount ?? 0,
      legendaryCardsCount: row.legendaryCardsCount ?? 0,
      completedCollectionsCount: row.completedCollectionsCount ?? 0,
      packsOpenedCount: row.packsOpenedCount ?? 0,
      albumCompletionPct: Number(((row.albumCompletionBps ?? 0) / 100).toFixed(1)),
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}
