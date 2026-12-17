import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import type { AuthContext } from "@/modules/auth/domain/types";
import { computeLevelFromXp } from "@/modules/users/domain/level";
import {
  canViewUserProfile,
  updateProfilePreferencesSchema,
  type PublicProfileDto,
  type UpdatedProfilePreferences,
} from "@/modules/users/domain/profile";
import {
  usersRepository,
  type UsersRepository,
} from "@/modules/users/infrastructure/users.repository";

export async function getVisibleProfileByUsername(
  username: string,
  viewer: AuthContext | null,
  repo: UsersRepository = usersRepository,
): Promise<PublicProfileDto> {
  const stored = await repo.findProfileByUsername(username);
  if (!stored) {
    throw new NotFoundError("Perfil de coleccionista no encontrado");
  }

  if (!canViewUserProfile(stored, viewer)) {
    throw new ForbiddenError("Este perfil es privado");
  }

  const levelInfo = computeLevelFromXp(stored.xp);

  return {
    id: stored.id,
    username: stored.username,
    displayName: stored.displayName,
    avatarUrl: stored.avatarUrl,
    bio: stored.bio,
    favoriteAgent: stored.favoriteAgent,
    favoriteRole: stored.favoriteRole,
    collectorTitle: stored.collectorTitle,
    isProfilePublic: stored.isProfilePublic,
    isOwner: viewer?.user.id === stored.id,
    joinedAt: stored.createdAt.toISOString(),
    level: stored.level,
    xp: stored.xp,
    xpProgress: {
      currentLevelXp: levelInfo.currentLevelXp,
      nextLevelXp: levelInfo.nextLevelXp,
      progressPct: levelInfo.progressPct,
    },
    stats: {
      uniqueCardsCount: stored.stats.uniqueCardsCount,
      totalCardsCount: stored.stats.totalCardsCount,
      legendaryCardsCount: stored.stats.legendaryCardsCount,
      completedCollectionsCount: stored.stats.completedCollectionsCount,
      packsOpenedCount: stored.stats.packsOpenedCount,
      albumCompletionPct: Number((stored.stats.albumCompletionBps / 100).toFixed(2)),
    },
  };
}

export async function updateOwnPreferences(
  userId: string,
  rawPayload: unknown,
  repo: UsersRepository = usersRepository,
): Promise<UpdatedProfilePreferences> {
  const input = updateProfilePreferencesSchema.parse(rawPayload);
  const updated = await repo.updatePreferences(userId, input);
  if (!updated) {
    throw new NotFoundError("Usuario no encontrado");
  }
  return updated;
}
