import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import type {
  ActiveSessionSummary,
  AuthContext,
  TwitchUserProfile,
  UserRole,
} from "@/modules/auth/domain/types";

export interface UpsertTwitchUserResult {
  userId: string;
  isNewUser: boolean;
  isBanned: boolean;
}

export interface AuthRepository {
  getWelcomeBonusGutocoins(): Promise<number>;
  upsertUserByTwitchId(
    profile: TwitchUserProfile,
    options: { grantAdminRole: boolean; welcomeBonusGutocoins: number },
  ): Promise<UpsertTwitchUserResult>;
  createSession(params: {
    userId: string;
    tokenHash: string;
    ipHash: string | null;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<{ id: string }>;
  findActiveSessionByTokenHash(tokenHash: string): Promise<AuthContext | null>;
  touchSessionLastSeen(sessionId: string): Promise<void>;
  revokeSessionByTokenHash(tokenHash: string): Promise<void>;
  revokeSessionById(sessionId: string, ownerUserId: string): Promise<boolean>;
  revokeAllSessionsForUser(userId: string): Promise<number>;
  listActiveSessionsForUser(
    userId: string,
    currentSessionId: string,
  ): Promise<ActiveSessionSummary[]>;
}

const VALID_ROLE_SET = new Set<string>(["USER", "MODERATOR", "ADMIN"]);

export class DrizzleAuthRepository implements AuthRepository {
  async getWelcomeBonusGutocoins(): Promise<number> {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "welcome_bonus_gutocoins"))
      .limit(1);

    const val = rows[0]?.value;
    if (typeof val === "number" && Number.isInteger(val) && val >= 0) {
      return val;
    }
    return 500;
  }

  async upsertUserByTwitchId(
    profile: TwitchUserProfile,
    options: { grantAdminRole: boolean; welcomeBonusGutocoins: number },
  ): Promise<UpsertTwitchUserResult> {
    const db = getDb();

    return db.transaction(async (tx) => {
      const existingRows = await tx
        .select({
          id: schema.users.id,
          isBanned: schema.users.isBanned,
        })
        .from(schema.users)
        .where(eq(schema.users.twitchId, profile.twitchId))
        .limit(1);

      const now = new Date();
      let userId: string;
      let isNewUser = false;
      let isBanned = false;

      if (existingRows[0]) {
        userId = existingRows[0].id;
        isBanned = existingRows[0].isBanned;

        await tx
          .update(schema.users)
          .set({
            username: profile.username,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            lastLoginAt: now,
          })
          .where(eq(schema.users.id, userId));
      } else {
        isNewUser = true;
        const inserted = await tx
          .insert(schema.users)
          .values({
            twitchId: profile.twitchId,
            username: profile.username,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            lastLoginAt: now,
          })
          .returning({ id: schema.users.id, isBanned: schema.users.isBanned });

        const created = inserted[0];
        if (!created) {
          throw new Error("Failed to create user record");
        }
        userId = created.id;
        isBanned = created.isBanned;

        // Credit welcome bonus through immutable ledger (never direct balance mutation)
        if (options.welcomeBonusGutocoins > 0) {
          const walletRows = await tx
            .select({
              id: schema.walletAccounts.id,
              balance: schema.walletAccounts.balance,
              lifetimeEarned: schema.walletAccounts.lifetimeEarned,
            })
            .from(schema.walletAccounts)
            .where(eq(schema.walletAccounts.userId, userId))
            .limit(1);

          const wallet = walletRows[0];
          if (wallet) {
            const nextBalance = wallet.balance + options.welcomeBonusGutocoins;
            await tx
              .update(schema.walletAccounts)
              .set({
                balance: nextBalance,
                lifetimeEarned: wallet.lifetimeEarned + options.welcomeBonusGutocoins,
              })
              .where(eq(schema.walletAccounts.id, wallet.id));

            await tx.insert(schema.walletTransactions).values({
              walletAccountId: wallet.id,
              userId,
              amount: options.welcomeBonusGutocoins,
              balanceAfter: nextBalance,
              txType: "WELCOME_BONUS",
              reason: "Bono de bienvenida a GUTACREW CARDS (Valorant Fan Collection)",
              referenceType: "USER_REGISTRATION",
              referenceId: userId,
              idempotencyKey: `welcome-bonus:${userId}`,
            });
          }
        }

        // Grant 1 free welcome normal pack voucher atomically on registration
        await tx
          .insert(schema.userPackVouchers)
          .values({
            userId,
            voucherType: "WELCOME_BASIC",
            label: "Pack Normal de Bienvenida (Gratis)",
            allowedPackCodes: ["BASIC_PACK"],
            source: "WELCOME",
            idempotencyKey: `welcome-pack:${userId}`,
          })
          .onConflictDoNothing({ target: schema.userPackVouchers.idempotencyKey });
      }

      if (options.grantAdminRole) {
        await tx
          .insert(schema.userRoles)
          .values({ userId, role: "ADMIN" })
          .onConflictDoNothing();
      }

      return { userId, isNewUser, isBanned };
    });
  }

  async createSession(params: {
    userId: string;
    tokenHash: string;
    ipHash: string | null;
    userAgent: string | null;
    expiresAt: Date;
  }): Promise<{ id: string }> {
    const db = getDb();
    const inserted = await db
      .insert(schema.userSessions)
      .values({
        userId: params.userId,
        tokenHash: params.tokenHash,
        ipHash: params.ipHash,
        userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
        expiresAt: params.expiresAt,
      })
      .returning({ id: schema.userSessions.id });

    const created = inserted[0];
    if (!created) {
      throw new Error("Failed to create session record");
    }
    return created;
  }

  async findActiveSessionByTokenHash(tokenHash: string): Promise<AuthContext | null> {
    const db = getDb();
    const now = new Date();

    const rows = await db
      .select({
        sessionId: schema.userSessions.id,
        sessionExpiresAt: schema.userSessions.expiresAt,
        userId: schema.users.id,
        twitchId: schema.users.twitchId,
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
        isBanned: schema.users.isBanned,
        createdAt: schema.users.createdAt,
        walletBalance: schema.walletAccounts.balance,
        uniqueCardsCount: schema.userStats.uniqueCardsCount,
        totalCardsCount: schema.userStats.totalCardsCount,
        legendaryCardsCount: schema.userStats.legendaryCardsCount,
        completedCollectionsCount: schema.userStats.completedCollectionsCount,
        packsOpenedCount: schema.userStats.packsOpenedCount,
        albumCompletionBps: schema.userStats.albumCompletionBps,
      })
      .from(schema.userSessions)
      .innerJoin(schema.users, eq(schema.userSessions.userId, schema.users.id))
      .leftJoin(schema.walletAccounts, eq(schema.walletAccounts.userId, schema.users.id))
      .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .where(
        and(
          eq(schema.userSessions.tokenHash, tokenHash),
          isNull(schema.userSessions.revokedAt),
          gt(schema.userSessions.expiresAt, now),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    const roleRows = await db
      .select({ role: schema.userRoles.role })
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, row.userId));

    const roles: UserRole[] = roleRows
      .map((r) => r.role)
      .filter((role): role is UserRole => VALID_ROLE_SET.has(role));

    return {
      sessionId: row.sessionId,
      sessionExpiresAt: row.sessionExpiresAt,
      user: {
        id: row.userId,
        twitchId: row.twitchId,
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
        isBanned: row.isBanned,
        createdAt: row.createdAt,
        roles: roles.length > 0 ? roles : ["USER"],
      },
      walletBalance: row.walletBalance ?? 0,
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

  async touchSessionLastSeen(sessionId: string): Promise<void> {
    const db = getDb();
    await db
      .update(schema.userSessions)
      .set({ lastSeenAt: new Date() })
      .where(
        and(
          eq(schema.userSessions.id, sessionId),
          sql`${schema.userSessions.lastSeenAt} < NOW() - INTERVAL '5 minutes'`,
        ),
      );
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    const db = getDb();
    await db
      .update(schema.userSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(schema.userSessions.tokenHash, tokenHash), isNull(schema.userSessions.revokedAt)),
      );
  }

  async revokeSessionById(sessionId: string, ownerUserId: string): Promise<boolean> {
    const db = getDb();
    const updated = await db
      .update(schema.userSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(schema.userSessions.id, sessionId),
          eq(schema.userSessions.userId, ownerUserId),
          isNull(schema.userSessions.revokedAt),
        ),
      )
      .returning({ id: schema.userSessions.id });
    return updated.length > 0;
  }

  async revokeAllSessionsForUser(userId: string): Promise<number> {
    const db = getDb();
    const updated = await db
      .update(schema.userSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(schema.userSessions.userId, userId), isNull(schema.userSessions.revokedAt)))
      .returning({ id: schema.userSessions.id });
    return updated.length;
  }

  async listActiveSessionsForUser(
    userId: string,
    currentSessionId: string,
  ): Promise<ActiveSessionSummary[]> {
    const db = getDb();
    const now = new Date();
    const rows = await db
      .select({
        id: schema.userSessions.id,
        userAgent: schema.userSessions.userAgent,
        createdAt: schema.userSessions.createdAt,
        lastSeenAt: schema.userSessions.lastSeenAt,
        expiresAt: schema.userSessions.expiresAt,
      })
      .from(schema.userSessions)
      .where(
        and(
          eq(schema.userSessions.userId, userId),
          isNull(schema.userSessions.revokedAt),
          gt(schema.userSessions.expiresAt, now),
        ),
      )
      .orderBy(desc(schema.userSessions.lastSeenAt));

    return rows.map((row) => ({
      ...row,
      isCurrent: row.id === currentSessionId,
    }));
  }
}

export const authRepository = new DrizzleAuthRepository();
