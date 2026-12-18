import { z } from "zod";
import { containsProfanity, PROFANITY_ERROR_MESSAGE } from "@/lib/security/profanity";
import { isAdmin, type AuthContext } from "@/modules/auth/domain/types";

export const VALORANT_AGENT_OPTIONS = [
  "",
  "Astra",
  "Breach",
  "Brimstone",
  "Chamber",
  "Clove",
  "Cypher",
  "Deadlock",
  "Fade",
  "Gekko",
  "Harbor",
  "Iso",
  "Jett",
  "KAY/O",
  "Killjoy",
  "Neon",
  "Omen",
  "Phoenix",
  "Raze",
  "Reyna",
  "Sage",
  "Skye",
  "Sova",
  "Tejo",
  "Veto",
  "Viper",
  "Vyse",
  "Waylay",
  "Yoru",
] as const;

export const VALORANT_ROLE_OPTIONS = [
  "",
  "Duelista",
  "Iniciador",
  "Controlador",
  "Centinela",
  "Flex",
] as const;

export const updateProfilePreferencesSchema = z
  .object({
    isProfilePublic: z.boolean().optional(),
    bio: z
      .string()
      .trim()
      .max(300, "La biografía no puede superar los 300 caracteres")
      .refine((v) => !containsProfanity(v), PROFANITY_ERROR_MESSAGE)
      .optional(),
    favoriteAgent: z
      .string()
      .trim()
      .max(40, "El agente favorito no puede superar 40 caracteres")
      .optional(),
    favoriteRole: z
      .enum(VALORANT_ROLE_OPTIONS, {
        error: "Rol no válido (Duelista, Iniciador, Controlador, Centinela o Flex)",
      })
      .optional(),
    collectorTitle: z
      .string()
      .trim()
      .max(48, "El título de coleccionista no puede superar los 48 caracteres")
      .refine((v) => !containsProfanity(v), PROFANITY_ERROR_MESSAGE)
      .optional(),
  })
  .refine(
    (data) =>
      data.isProfilePublic !== undefined ||
      data.bio !== undefined ||
      data.favoriteAgent !== undefined ||
      data.favoriteRole !== undefined ||
      data.collectorTitle !== undefined,
    "Debe enviarse al menos un campo para actualizar",
  );

export type UpdateProfilePreferencesInput = z.infer<typeof updateProfilePreferencesSchema>;

export interface UpdatedProfilePreferences {
  isProfilePublic: boolean;
  bio: string;
  favoriteAgent: string;
  favoriteRole: string;
  collectorTitle: string;
}

export interface StoredUserProfile {
  id: string;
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
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  favoriteAgent: string;
  favoriteRole: string;
  collectorTitle: string;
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
