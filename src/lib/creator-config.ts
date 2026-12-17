export const CREATOR_LINKS_SETTING_KEY = "creator_links";

export interface CreatorCommunityConfig {
  paypalEnabled: boolean;
  paypalUrl: string;
  paypalMessage: string;
  twitchUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  twitterUrl: string;
}

export const DEFAULT_CREATOR_CONFIG: CreatorCommunityConfig = {
  paypalEnabled: true,
  paypalUrl: "",
  paypalMessage:
    "Si quieres ayudarme a mantener el hosting de la página, puedes hacerlo a través de este enlace",
  twitchUrl: "https://www.twitch.tv/gutaardo16_",
  instagramUrl: "https://www.instagram.com/gutaardo16_",
  tiktokUrl: "https://www.tiktok.com/@gutaardo16_",
  twitterUrl: "https://x.com/gutaardo16_",
};

export function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function parseCreatorCommunityConfig(raw: unknown): CreatorCommunityConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CREATOR_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    paypalEnabled:
      typeof obj.paypalEnabled === "boolean"
        ? obj.paypalEnabled
        : DEFAULT_CREATOR_CONFIG.paypalEnabled,
    paypalUrl:
      typeof obj.paypalUrl === "string"
        ? sanitizeHttpsUrl(obj.paypalUrl)
        : DEFAULT_CREATOR_CONFIG.paypalUrl,
    paypalMessage:
      typeof obj.paypalMessage === "string" && obj.paypalMessage.trim().length > 0
        ? obj.paypalMessage.trim().slice(0, 240)
        : DEFAULT_CREATOR_CONFIG.paypalMessage,
    twitchUrl:
      "twitchUrl" in obj ? sanitizeHttpsUrl(obj.twitchUrl) : DEFAULT_CREATOR_CONFIG.twitchUrl,
    instagramUrl:
      "instagramUrl" in obj
        ? sanitizeHttpsUrl(obj.instagramUrl)
        : DEFAULT_CREATOR_CONFIG.instagramUrl,
    tiktokUrl:
      "tiktokUrl" in obj ? sanitizeHttpsUrl(obj.tiktokUrl) : DEFAULT_CREATOR_CONFIG.tiktokUrl,
    twitterUrl:
      "twitterUrl" in obj ? sanitizeHttpsUrl(obj.twitterUrl) : DEFAULT_CREATOR_CONFIG.twitterUrl,
  };
}
