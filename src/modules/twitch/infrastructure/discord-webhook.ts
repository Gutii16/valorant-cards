import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";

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
 * Fire-and-forget announcement when a non-admin collector reaches 50%+ of the active album.
 * Idempotent per user via `system_settings` so it only fires once.
 */
export async function notifyDiscordAlbumMilestone50(payload: {
  userId: string;
  username: string;
  displayName: string;
  albumCompletionPct: number;
  uniqueCardsCount: number;
}): Promise<void> {
  try {
    const normalizedUser = payload.username.trim().toLowerCase().replace(/^@/, "");
    if (!normalizedUser || normalizedUser === "gutaardo16_") {
      return;
    }

    const db = getDb();
    const adminRows = await db
      .select({ role: schema.userRoles.role })
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, payload.userId))
      .limit(5);
    if (adminRows.some((r) => r.role === "ADMIN")) {
      return;
    }

    const settingKey = `discord_milestone_50_${payload.userId}`;
    const inserted = await db
      .insert(schema.systemSettings)
      .values({
        key: settingKey,
        value: {
          notifiedAt: new Date().toISOString(),
          albumCompletionPct: payload.albumCompletionPct,
        },
        description: `Aviso único en Discord por alcanzar el 50% del álbum (@${normalizedUser})`,
      })
      .onConflictDoNothing()
      .returning({ key: schema.systemSettings.key });

    if (inserted.length === 0) {
      return;
    }

    const webhookRows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "discord_webhook_url"))
      .limit(1);

    const rawUrl = typeof webhookRows[0]?.value === "string" ? webhookRows[0].value.trim() : "";
    if (!rawUrl || !isValidDiscordWebhookUrl(rawUrl)) {
      return;
    }

    const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const profileUrl = `${baseUrl}/profile/${encodeURIComponent(normalizedUser)}`;

    await fetch(rawUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        username: "GUTACREW CARDS | GTD",
        embeds: [
          {
            title: "🏆 ¡HITO HISTÓRICO: 50% DEL ÁLBUM COMPLETADO!",
            url: profileUrl,
            description: `¡**${payload.displayName}** (@${normalizedUser}) ha superado el **${payload.albumCompletionPct.toFixed(1)}% del álbum** (${payload.uniqueCardsCount} cartas únicas) y ya está a mitad de camino del **Premio Especial Secreto del 100%**!\n\n👉 [**Ver perfil de ${payload.displayName}**](${profileUrl})`,
            color: 0xf59e0b,
            footer: { text: "GUTACREW CARDS | VALORANT FAN COLLECTION" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {
    // Non-blocking
  }
}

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
 * Skips ADMIN users (streamer/staff don't count for community pulls) and renders the card
 * as a large full-width Discord embed image with prominent collector attribution.
 */
export async function notifyDiscordLegendaryPull(
  payload: DiscordLegendaryAnnouncement,
): Promise<void> {
  try {
    const normalizedUser = payload.collectorUsername.trim().toLowerCase().replace(/^@/, "");
    if (!normalizedUser || normalizedUser === "gutaardo16_") {
      return;
    }

    const db = getDb();

    // Also skip any user who holds the ADMIN role in user_roles
    const adminRows = await db
      .select({ userId: schema.userRoles.userId })
      .from(schema.userRoles)
      .innerJoin(schema.users, eq(schema.users.id, schema.userRoles.userId))
      .where(eq(schema.users.username, normalizedUser))
      .limit(5);
    if (adminRows.length > 0) {
      const roleRows = await db
        .select({ role: schema.userRoles.role })
        .from(schema.userRoles)
        .where(eq(schema.userRoles.userId, adminRows[0]!.userId));
      if (roleRows.some((r) => r.role === "ADMIN")) {
        return;
      }
    }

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
            description: `🔥 **${payload.collectorDisplayName}** (\`@${payload.collectorUsername}\`) ha sacado una **LEGENDARIA**${payload.wasNewDiscovery ? " · ✨ **¡NUEVA EN SU ÁLBUM!**" : ""}`,
            color: 0xff2e4c,
            author: {
              name: `${payload.collectorDisplayName} (@${payload.collectorUsername})`,
              url: profileUrl,
              ...(payload.collectorAvatarUrl ? { icon_url: payload.collectorAvatarUrl } : {}),
            },
            fields: [
              { name: "🎴 Carta", value: `**${payload.cardName}**`, inline: true },
              { name: "📂 Categoría", value: payload.cardCategory, inline: true },
              { name: "📦 Pack", value: payload.packName, inline: true },
            ],
            ...(payload.collectorAvatarUrl ? { thumbnail: { url: payload.collectorAvatarUrl } } : {}),
            image: { url: imageUrl },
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

const WEEKLY_LEADERBOARD_LAST_EXECUTION_KEY = "weekly_leaderboard_last_execution";
const RANK_MEDALS = ["🥇", "🥈", "🥉"] as const;

export interface WeeklyLeaderboardNotificationResult {
  sent: boolean;
  reason?: string;
  entriesCount?: number;
}

/**
 * Sends the weekly Top 10 collector ranking embed to the configured Discord webhook.
 * Idempotent when called from Vercel Schedules via `executionId`.
 */
export async function sendDiscordWeeklyLeaderboard(options: {
  executionId?: string;
  referenceDate?: Date;
} = {}): Promise<WeeklyLeaderboardNotificationResult> {
  const db = getDb();

  if (options.executionId) {
    const prevRows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, WEEKLY_LEADERBOARD_LAST_EXECUTION_KEY))
      .limit(1);

    const prev = prevRows[0]?.value as { executionId?: unknown } | undefined;
    if (prev?.executionId === options.executionId) {
      return { sent: false, reason: "DUPLICATE_EXECUTION" };
    }
  }

  const webhookRows = await db
    .select({ value: schema.systemSettings.value })
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.key, "discord_webhook_url"))
    .limit(1);

  const rawUrl = typeof webhookRows[0]?.value === "string" ? webhookRows[0].value.trim() : "";
  if (!rawUrl || !isValidDiscordWebhookUrl(rawUrl)) {
    return { sent: false, reason: "DISCORD_WEBHOOK_NOT_CONFIGURED" };
  }

  const leaderboard = await getLeaderboardService({
    metric: "unique_cards",
    page: 1,
    pageSize: 10,
  });

  if (leaderboard.entries.length === 0) {
    return { sent: false, reason: "EMPTY_LEADERBOARD", entriesCount: 0 };
  }

  const refDate = options.referenceDate ?? new Date();
  const formattedDate = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(refDate);
  const capitalizedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);

  const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const leaderboardUrl = `${baseUrl}/leaderboard`;

  const lines = leaderboard.entries.map((entry, idx) => {
    const prefix = idx < RANK_MEDALS.length ? RANK_MEDALS[idx] : `\`#${entry.rank}\``;
    const legStr = entry.legendaryCardsCount > 0 ? ` · 👑 ${entry.legendaryCardsCount}` : "";
    return `${prefix} **${entry.displayName}** — **${entry.uniqueCardsCount}** cartas (${entry.albumCompletionPct}%)${legStr} · Nv.${entry.level}`;
  });

  const leaderAvatar = leaderboard.entries[0]?.avatarUrl ?? null;

  const response = await fetch(rawUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      username: "GUTACREW CARDS | GTD",
      embeds: [
        {
          title: "🏆 RANKING SEMANAL — GUTACREW CARDS",
          url: leaderboardUrl,
          description: `📅 **${capitalizedDate}**\nTop ${leaderboard.entries.length} coleccionistas de la comunidad (${leaderboard.pagination.total} participantes activos):\n\n${lines.join("\n")}\n\n👉 [**Ver clasificación completa y álbumes**](${leaderboardUrl})`,
          color: 0xf59e0b,
          ...(leaderAvatar ? { thumbnail: { url: leaderAvatar } } : {}),
          footer: { text: "GUTACREW CARDS | Corte semanal cada domingo (20:00 CET/CEST)" },
          timestamp: refDate.toISOString(),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Discord webhook respondió HTTP ${response.status}`);
  }

  if (options.executionId) {
    const nextValue = {
      executionId: options.executionId,
      sentAt: new Date().toISOString(),
      entriesCount: leaderboard.entries.length,
    };
    await db
      .insert(schema.systemSettings)
      .values({
        key: WEEKLY_LEADERBOARD_LAST_EXECUTION_KEY,
        value: nextValue,
        description: "Última ejecución enviada del ranking semanal en Discord (idempotencia)",
      })
      .onConflictDoUpdate({
        target: schema.systemSettings.key,
        set: {
          value: nextValue,
          updatedAt: new Date(),
        },
      });
  }

  return { sent: true, entriesCount: leaderboard.entries.length };
}
