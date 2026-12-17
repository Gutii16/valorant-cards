import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import type {
  StoredUserProfile,
  UpdatedProfilePreferences,
  UpdateProfilePreferencesInput,
} from "@/modules/users/domain/profile";

export interface UsersRepository {
  findProfileByUsername(username: string): Promise<StoredUserProfile | null>;
  updatePreferences(
    userId: string,
    input: UpdateProfilePreferencesInput,
  ): Promise<UpdatedProfilePreferences | null>;
}

export class DrizzleUsersRepository implements UsersRepository {
  async findProfileByUsername(username: string): Promise<StoredUserProfile | null> {
    const db = getDb();
    const normalized = username.trim().toLowerCase();
    if (!normalized) return null;

    const rows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
        bio: schema.users.bio,
        favoriteAgent: schema.users.favoriteAgent,
        favoriteRole: schema.users.favoriteRole,
        collectorTitle: schema.users.collectorTitle,
        isProfilePublic: schema.users.isProfilePublic,
        level: schema.users.level,
        xp: schema.users.xp,
        createdAt: schema.users.createdAt,
        uniqueCardsCount: schema.userStats.uniqueCardsCount,
        totalCardsCount: schema.userStats.totalCardsCount,
        legendaryCardsCount: schema.userStats.legendaryCardsCount,
        completedCollectionsCount: schema.userStats.completedCollectionsCount,
        packsOpenedCount: schema.userStats.packsOpenedCount,
        albumCompletionBps: schema.userStats.albumCompletionBps,
      })
      .from(schema.users)
      .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .where(sql`LOWER(${schema.users.username}) = ${normalized}`)
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      bio: row.bio,
      favoriteAgent: row.favoriteAgent,
      favoriteRole: row.favoriteRole,
      collectorTitle: row.collectorTitle,
      isProfilePublic: row.isProfilePublic,
      level: row.level,
      xp: row.xp,
      createdAt: row.createdAt,
      stats: {
        uniqueCardsCount: row.uniqueCardsCount ?? 0,
        totalCardsCount: row.totalCardsCount ?? 0,
        legendaryCardsCount: row.legendaryCardsCount ?? 0,
        completedCollectionsCount: row.completedCollectionsCount ?? 0,
        packsOpenedCount: row.packsOpenedCount ?? 0,
        albumCompletionBps: row.albumCompletionBps ?? 0,
      },
    };
  }

  async updatePreferences(
    userId: string,
    input: UpdateProfilePreferencesInput,
  ): Promise<UpdatedProfilePreferences | null> {
    const db = getDb();
    const updateValues: Partial<UpdatedProfilePreferences> = {};
    if (input.isProfilePublic !== undefined) {
      updateValues.isProfilePublic = input.isProfilePublic;
    }
    if (input.bio !== undefined) {
      updateValues.bio = input.bio;
    }
    if (input.favoriteAgent !== undefined) {
      updateValues.favoriteAgent = input.favoriteAgent;
    }
    if (input.favoriteRole !== undefined) {
      updateValues.favoriteRole = input.favoriteRole;
    }
    if (input.collectorTitle !== undefined) {
      updateValues.collectorTitle = input.collectorTitle;
    }

    const updated = await db
      .update(schema.users)
      .set(updateValues)
      .where(eq(schema.users.id, userId))
      .returning({
        isProfilePublic: schema.users.isProfilePublic,
        bio: schema.users.bio,
        favoriteAgent: schema.users.favoriteAgent,
        favoriteRole: schema.users.favoriteRole,
        collectorTitle: schema.users.collectorTitle,
      });

    return updated[0] ?? null;
  }
}

export const usersRepository = new DrizzleUsersRepository();
