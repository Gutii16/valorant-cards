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

export const getCreatorCommunityConfig = cache(async (): Promise<CreatorCommunityConfig> => {
  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, CREATOR_LINKS_SETTING_KEY))
      .limit(1);

    if (!rows[0]) {
      return { ...DEFAULT_CREATOR_CONFIG };
    }
    return parseCreatorCommunityConfig(rows[0].value);
  } catch {
    return { ...DEFAULT_CREATOR_CONFIG };
  }
});
