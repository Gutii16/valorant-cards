import { z } from "zod";
import { isAdmin, type AuthContext } from "@/modules/auth/domain/types";

export const updateProfilePreferencesSchema = z
  .object({
    isProfilePublic: z.boolean().optional(),
    bio: z.string().trim().max(300, "La biografía no puede superar los 300 caracteres").optional(),
  })
  .refine(
    (data) => data.isProfilePublic !== undefined || data.bio !== undefined,
    "Debe enviarse al menos un campo para actualizar",
  );

export type UpdateProfilePreferencesInput = z.infer<typeof updateProfilePreferencesSchema>;

export interface StoredUserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  isProfilePublic: boolean;
  level: number;
  xp: number;
  createdAt: Date;
  stats: {
    uniqueCardsCount: number;
    totalCardsCount: number;
    legendaryCardsCount: number;
    completedCollectionsCount: number;
    packsOpenedCount: number;
    albumCompletionBps: number;
  };
}

export interface PublicProfileDto {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  isProfilePublic: boolean;
  isOwner: boolean;
  joinedAt: string;
  level: number;
  xp: number;
  xpProgress: {
    currentLevelXp: number;
    nextLevelXp: number;
    progressPct: number;
  };
  stats: {
    uniqueCardsCount: number;
    totalCardsCount: number;
    legendaryCardsCount: number;
    completedCollectionsCount: number;
    packsOpenedCount: number;
    albumCompletionPct: number;
  };
}

export function canViewUserProfile(
  profile: Pick<StoredUserProfile, "id" | "isProfilePublic">,
  viewer: AuthContext | null,
): boolean {
  if (profile.isProfilePublic) {
    return true;
  }
  if (!viewer) {
    return false;
  }
  if (viewer.user.id === profile.id) {
    return true;
  }
  return isAdmin(viewer.user);
}
