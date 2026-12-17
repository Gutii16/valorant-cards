import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import {
  CREATOR_LINKS_SETTING_KEY,
  DEFAULT_CREATOR_CONFIG,
  parseCreatorCommunityConfig,
  type CreatorCommunityConfig,
} from "./creator-config";

export {
  CREATOR_LINKS_SETTING_KEY,
  DEFAULT_CREATOR_CONFIG,
  parseCreatorCommunityConfig,
  sanitizeHttpsUrl,
  type CreatorCommunityConfig,
} from "./creator-config";

let cachedCreatorConfig: { value: CreatorCommunityConfig; expiresAt: number } | null = null;
const CREATOR_CONFIG_TTL_MS = 30_000;

export function invalidateCreatorConfigCache(): void {
  cachedCreatorConfig = null;
}

export const getCreatorCommunityConfig = cache(async (): Promise<CreatorCommunityConfig> => {
  if (cachedCreatorConfig && Date.now() < cachedCreatorConfig.expiresAt) {
    return cachedCreatorConfig.value;
  }

  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, CREATOR_LINKS_SETTING_KEY))
      .limit(1);

    const parsed = rows[0] ? parseCreatorCommunityConfig(rows[0].value) : { ...DEFAULT_CREATOR_CONFIG };
    cachedCreatorConfig = { value: parsed, expiresAt: Date.now() + CREATOR_CONFIG_TTL_MS };
    return parsed;
  } catch {
    return { ...DEFAULT_CREATOR_CONFIG };
  }
});
