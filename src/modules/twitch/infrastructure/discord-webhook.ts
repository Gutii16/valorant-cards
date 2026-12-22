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

export interface DiscordSiteStatusAnnouncement {
  isOnline: boolean;
  reason: "MANUAL" | "STREAM_OFFLINE" | "SCHEDULED_CLOSE" | null;
  closeAtTime: string | null;
}

const SITE_STATUS_LAST_NOTIFIED_KEY = "site_status_last_notified";

/**
 * Fire-and-forget announcement when GUTACREW CARDS transitions between ONLINE and OFFLINE.
 * Uses the configured `discord_webhook_url` in `system_settings`.
 */
export async function notifyDiscordSiteStatusChange(
  payload: DiscordSiteStatusAnnouncement,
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
    const packsUrl = `${baseUrl}/packs`;

    let title: string;
    let description: string;
    let color: number;

    if (payload.isOnline) {
      color = 0x10b981; // Emerald green
      title = "🟢 ¡GUTACREW CARDS YA ESTÁ ONLINE!";
      const closeLine = payload.closeAtTime
        ? `\n\n⏰ **Abierta hoy hasta las ${payload.closeAtTime}** (hora de España).`
        : "";
      description = `¡Ya puedes entrar a abrir tus **packs gratis cada 10 minutos**, intercambiar cartas y completar tu álbum!\n\n👉 [**Entrar a abrir packs**](${packsUrl})${closeLine}`;
    } else {
      color = 0xff2e4c; // Valorant red
      title = "🔴 GUTACREW CARDS HA CERRADO POR HOY";
      if (payload.reason === "SCHEDULED_CLOSE" && payload.closeAtTime) {
        description = `La sesión de hoy ha cerrado automáticamente a las **${payload.closeAtTime}** (hora de España).\n\n¡Gracias por pasarte a abrir packs! Tus cartas, packs y saldo están 100% a salvo hasta el próximo directo.`;
      } else if (payload.reason === "STREAM_OFFLINE") {
        description =
          "El directo ha terminado y la web descansa hasta el próximo stream de **@gutaardo16_**.\n\n¡Tus cartas, packs y saldo siguen 100% a salvo!";
      } else {
        description =
          "La web ha entrado temporalmente en **modo mantenimiento**.\n\n¡No te preocupes, tus cartas, packs y saldo están a salvo y volvemos muy pronto!";
      }
    }

    await fetch(rawUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        username: "GUTACREW CARDS | GTD",
        embeds: [
          {
            title,
            url: payload.isOnline ? packsUrl : baseUrl,
            description,
            color,
            footer: { text: "GUTACREW CARDS | VALORANT FAN COLLECTION" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {
    // Non-blocking: never fail admin actions or bot polling because of Discord webhook hiccups
  }
}

/**
 * Checks if the effective ONLINE/OFFLINE state changed compared to the last notified state
 * stored in `system_settings`. If it changed, persists the new state and sends the Discord embed.
 * On first-ever run (no record yet), seeds the state without sending a spurious notification
 * unless `forceOnFirstRun` is true (e.g. explicit admin toggle).
 */
export async function syncDiscordSiteStatusNotification(
  payload: DiscordSiteStatusAnnouncement,
  options: { forceOnFirstRun?: boolean } = {},
): Promise<boolean> {
  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, SITE_STATUS_LAST_NOTIFIED_KEY))
      .limit(1);

    const existing = rows[0]?.value as { isOnline?: unknown } | undefined;
    const hasPrevious = typeof existing?.isOnline === "boolean";
    const previousOnline = hasPrevious ? (existing.isOnline as boolean) : null;

    if (hasPrevious && previousOnline === payload.isOnline) {
      return false;
    }

    const nextValue = {
      isOnline: payload.isOnline,
      reason: payload.reason,
      updatedAt: new Date().toISOString(),
    };

    await db
      .insert(schema.systemSettings)
      .values({
        key: SITE_STATUS_LAST_NOTIFIED_KEY,
        value: nextValue,
        description: "Último estado ONLINE/OFFLINE notificado a Discord para evitar duplicados",
      })
      .onConflictDoUpdate({
        target: schema.systemSettings.key,
        set: {
          value: nextValue,
          updatedAt: new Date(),
        },
      });

    if (!hasPrevious && !options.forceOnFirstRun) {
      return false;
    }

    await notifyDiscordSiteStatusChange(payload);
    return true;
  } catch {
    return false;
  }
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
        username: "GUTACREW CARDS | GTD",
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
            footer: { text: "GUTACREW CARDS | VALORANT FAN COLLECTION" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {
    // Non-blocking: never fail a pack opening because of Discord webhook network hiccups
  }
}
