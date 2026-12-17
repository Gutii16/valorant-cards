export const USER_ROLES = ["USER", "MODERATOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface TwitchUserProfile {
  twitchId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface SessionUser {
  id: string;
  twitchId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  favoriteAgent: string;
  favoriteRole: string;
  collectorTitle: string;
  isProfilePublic: boolean;
  level: number;
  xp: number;
  isBanned: boolean;
  createdAt: Date;
  roles: UserRole[];
}

export interface AuthContext {
  sessionId: string;
  sessionExpiresAt: Date;
  user: SessionUser;
  walletBalance: number;
  stats: {
    uniqueCardsCount: number;
    totalCardsCount: number;
    legendaryCardsCount: number;
    completedCollectionsCount: number;
    packsOpenedCount: number;
    albumCompletionBps: number;
  };
}

export interface ActiveSessionSummary {
  id: string;
  userAgent: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  isCurrent: boolean;
}

export function hasRole(
  user: Pick<SessionUser, "roles"> | null | undefined,
  role: UserRole,
): boolean {
  if (!user) return false;
  return user.roles.includes(role);
}

export function isAdmin(user: Pick<SessionUser, "roles"> | null | undefined): boolean {
  return hasRole(user, "ADMIN");
}
