import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";

const DISCORD_WEBHOOK_PREFIXES = [
  "https://discord.com/api/webhooks/",
  "https://discordapp.com/api/webhooks/",
];

export function isValidDiscordWebhookUrl(url: string): boolean {
  const trimmed = url.trim();
  return DISCORD_WEBHOOK_PREFIXES.some((prefix) => trimmed.startsWith(prefix)) && trimmed.length <= 300;
}

export interface DiscordLegendaryAnnouncement {
  collectorDisplayName: string;
  collectorUsername: string;
  collectorAvatarUrl: string | null;
  packName: string;
  cardName: string;
  cardCategory: string;
  cardImageUrl: string;
  wasNewDiscovery: boolean;
}

/**
 * Fire-and-forget announcement of a Legendary pull into the configured Discord webhook.
 * Never throws or blocks pack openings if Discord is unconfigured or temporarily unreachable.
 */
export async function notifyDiscordLegendaryPull(
  payload: DiscordLegendaryAnnouncement,
): Promise<void> {
  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "discord_webhook_url"))
      .limit(1);

    const rawUrl = typeof rows[0]?.value === "string" ? rows[0].value.trim() : "";
    if (!rawUrl || !isValidDiscordWebhookUrl(rawUrl)) {
      return;
    }

    const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const profileUrl = `${baseUrl}/profile/${encodeURIComponent(payload.collectorUsername)}`;
    const imageUrl = payload.cardImageUrl.startsWith("http")
      ? payload.cardImageUrl
      : `${baseUrl}${payload.cardImageUrl}`;

    await fetch(rawUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        username: "VALORANT COLLECTION | GTD",
        embeds: [
          {
            title: `👑 ¡CARTA LEGENDARIA! — ${payload.cardName}`,
            url: profileUrl,
            description: `**${payload.collectorDisplayName}** ha sacado **${payload.cardName}** (${payload.cardCategory}) en *${payload.packName}*${payload.wasNewDiscovery ? " · **¡NUEVA EN SU ÁLBUM!**" : ""}`,
            color: 0xff2e4c,
            author: {
              name: `@${payload.collectorUsername}`,
              url: profileUrl,
              ...(payload.collectorAvatarUrl ? { icon_url: payload.collectorAvatarUrl } : {}),
            },
            thumbnail: { url: imageUrl },
            footer: { text: "VALORANT COLLECTION | GUTACREW · valorantcards.com" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {
    // Non-blocking: never fail a pack opening because of Discord webhook network hiccups
  }
}
