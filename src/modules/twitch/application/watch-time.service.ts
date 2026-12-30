import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { getServerEnv } from "@/lib/env";
import { applyWalletLedgerEntryTx } from "@/modules/economy/infrastructure/economy.repository";

export const DEFAULT_WATCH_TIME_REWARD_GC = 25;
export const DEFAULT_WATCH_TIME_INTERVAL_MINUTES = 30;

function getMadridDayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const watchTimeRewardSchema = z.object({
  channelLogin: z.string().trim().min(1).max(60),
  bucketKey: z.string().trim().min(6).max(64),
  viewers: z.array(z.string().trim().min(1).max(60)).max(500),
  mode: z.enum(["reward", "heartbeat"]).optional().default("reward"),
  minutesDelta: z.coerce.number().int().min(1).max(30).optional().default(5),
});

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

interface CachedStreamStatus {
  channelLogin: string;
  isLive: boolean;
  checkedAtMs: number;
}

let cachedAppToken: CachedToken | null = null;
let cachedStreamStatus: CachedStreamStatus | null = null;
const avatarLookupCooldown = new Map<string, number>();

/**
 * Backfills missing Twitch profile photos (`profile_image_url`) via Twitch Helix Users API
 * for users created through Twitch chat (!pack / watch-time) who haven't signed in on web yet.
 */
export async function syncMissingTwitchAvatars(
  candidates: Array<{ userId: string; username: string; avatarUrl: string | null }>,
): Promise<Map<string, string>> {
  const resolved = new Map<string, string>();
  const now = Date.now();
  const missing = candidates
    .filter((c) => {
      if (c.avatarUrl && c.avatarUrl.trim().length > 0) return false;
      const login = c.username.trim().toLowerCase();
      if (!login) return false;
      const lastAttempt = avatarLookupCooldown.get(login) ?? 0;
      return now - lastAttempt > 10 * 60_000;
    })
    .slice(0, 100);

  if (missing.length === 0) return resolved;

  const env = getServerEnv();
  const token = await getTwitchAppAccessToken();
  if (!token || !env.TWITCH_CLIENT_ID) return resolved;

  for (const m of missing) {
    avatarLookupCooldown.set(m.username.trim().toLowerCase(), now);
  }

  try {
    const params = new URLSearchParams();
    for (const m of missing) {
      params.append("login", m.username.trim().toLowerCase());
    }
    const res = await fetch(`https://api.twitch.tv/helix/users?${params.toString()}`, {
      headers: {
        "Client-Id": env.TWITCH_CLIENT_ID,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return resolved;

    const json = (await res.json()) as {
      data?: Array<{ login?: string; profile_image_url?: string }>;
    };
    const byLogin = new Map<string, string>();
    for (const u of json.data ?? []) {
      if (u.login && u.profile_image_url) {
        byLogin.set(u.login.toLowerCase(), u.profile_image_url);
      }
    }
    if (byLogin.size === 0) return resolved;

    const db = getDb();
    await Promise.all(
      missing.map(async (m) => {
        const avatar = byLogin.get(m.username.trim().toLowerCase());
        if (!avatar) return;
        resolved.set(m.userId, avatar);
        await db
          .update(schema.users)
          .set({ avatarUrl: avatar })
          .where(eq(schema.users.id, m.userId))
          .catch(() => undefined);
      }),
    );
  } catch {
    // Non-fatal: fallback to styled initials avatar if Helix is unreachable
  }

  return resolved;
}

async function getTwitchAppAccessToken(): Promise<string | null> {
  const now = Date.now();
  if (cachedAppToken && cachedAppToken.expiresAtMs > now + 60_000) {
    return cachedAppToken.accessToken;
  }

  const env = getServerEnv();
  if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
    return null;
  }

  try {
    const body = new URLSearchParams({
      client_id: env.TWITCH_CLIENT_ID,
      client_secret: env.TWITCH_CLIENT_SECRET,
      grant_type: "client_credentials",
    });
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) return null;

    cachedAppToken = {
      accessToken: json.access_token,
      expiresAtMs: now + Math.max(300, (json.expires_in ?? 3600) - 120) * 1000,
    };
    return cachedAppToken.accessToken;
  } catch {
    return null;
  }
}

export async function isTwitchChannelLive(channelLogin: string): Promise<boolean> {
  const normalized = channelLogin.trim().toLowerCase().replace(/^@/, "");
  const now = Date.now();
  if (
    cachedStreamStatus &&
    cachedStreamStatus.channelLogin === normalized &&
    now - cachedStreamStatus.checkedAtMs < 60_000
  ) {
    return cachedStreamStatus.isLive;
  }

  const env = getServerEnv();
  const token = await getTwitchAppAccessToken();
  if (!token || !env.TWITCH_CLIENT_ID) {
    return false;
  }

  try {
    const res = await fetch(
      `https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(normalized)}`,
      {
        headers: {
          "Client-Id": env.TWITCH_CLIENT_ID,
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: Array<{ type?: string }> };
    const isLive = Array.isArray(json.data) && json.data.some((s) => s.type === "live");
    cachedStreamStatus = { channelLogin: normalized, isLive, checkedAtMs: now };
    return isLive;
  } catch {
    return false;
  }
}

export interface WatchTimeRewardResult {
  isLive: boolean;
  bucketKey: string;
  rewardGutocoins: number;
  intervalMinutes: number;
  eligibleRegisteredCount: number;
  rewardedCount: number;
  alreadyCreditedCount: number;
}

export async function processWatchTimeRewards(rawBody: unknown): Promise<WatchTimeRewardResult> {
  const input = watchTimeRewardSchema.parse(rawBody);
  const db = getDb();

  const settingsRows = await db
    .select({ key: schema.systemSettings.key, value: schema.systemSettings.value })
    .from(schema.systemSettings)
    .where(
      inArray(schema.systemSettings.key, [
        "watch_time_reward_gc",
        "watch_time_interval_minutes",
      ]),
    );

  let rewardGutocoins = DEFAULT_WATCH_TIME_REWARD_GC;
  let intervalMinutes = DEFAULT_WATCH_TIME_INTERVAL_MINUTES;
  for (const row of settingsRows) {
    const num = typeof row.value === "number" ? row.value : Number(row.value);
    if (!Number.isFinite(num) || num <= 0) continue;
    if (row.key === "watch_time_reward_gc") rewardGutocoins = Math.floor(num);
    if (row.key === "watch_time_interval_minutes") intervalMinutes = Math.floor(num);
  }

  const isLive = await isTwitchChannelLive(input.channelLogin);
  if (!isLive) {
    return {
      isLive: false,
      bucketKey: input.bucketKey,
      rewardGutocoins,
      intervalMinutes,
      eligibleRegisteredCount: 0,
      rewardedCount: 0,
      alreadyCreditedCount: 0,
    };
  }

  const normalizedViewers = Array.from(
    new Set(
      input.viewers
        .map((v) => v.trim().toLowerCase().replace(/^@/, ""))
        .filter((v) => v.length > 0),
    ),
  );

  if (normalizedViewers.length === 0) {
    return {
      isLive: true,
      bucketKey: input.bucketKey,
      rewardGutocoins,
      intervalMinutes,
      eligibleRegisteredCount: 0,
      rewardedCount: 0,
      alreadyCreditedCount: 0,
    };
  }

  const matchedUsers = await db
    .select({
      id: schema.users.id,
      username: schema.users.username,
      watchTimeMinutes: schema.users.watchTimeMinutes,
      dailyWatchMinutes: schema.users.dailyWatchMinutes,
      dailyWatchDay: schema.users.dailyWatchDay,
      streamStreakDays: schema.users.streamStreakDays,
      lastStreamDay: schema.users.lastStreamDay,
    })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.isBanned, false),
        inArray(sql`LOWER(${schema.users.username})`, normalizedViewers),
      ),
    );

  if (input.mode === "heartbeat") {
    if (matchedUsers.length > 0) {
      const userIds = matchedUsers.map((u) => u.id);
      const now = new Date();
      const madridDayKey = getMadridDayKey(now);

      // Update lifetime + daily watch-time (resets automatically every day in Europe/Madrid)
      for (const u of matchedUsers) {
        const prevDaily = u.dailyWatchDay === madridDayKey ? u.dailyWatchMinutes : 0;
        const nextDaily = prevDaily + input.minutesDelta;

        await db
          .update(schema.users)
          .set({
            watchTimeMinutes: sql`${schema.users.watchTimeMinutes} + ${input.minutesDelta}`,
            dailyWatchMinutes: nextDaily,
            dailyWatchDay: madridDayKey,
            updatedAt: now,
          })
          .where(eq(schema.users.id, u.id));

        // Daily +50 GC reward when reaching 30 minutes of Twitch watch-time today
        if (prevDaily < 30 && nextDaily >= 30) {
          await db.transaction(async (tx) => {
            await applyWalletLedgerEntryTx(tx, {
              userId: u.id,
              amount: 50,
              txType: "TWITCH_REWARD",
              reason: `Desbloqueo diario de packs en la web (+50 GC · 30 min hoy viendo a @${input.channelLogin})`,
              referenceType: "TWITCH_WATCH_TIME_UNLOCK",
              idempotencyKey: `watchtime-unlock-30m:${u.id}:${madridDayKey}`,
            });
          });
        }
      }

      // Update daily stream watch streak (3d -> Basic, 5d -> Gold, 7d -> Diamond)
      const todayKey = now.toISOString().slice(0, 10);
      const yesterdayKey = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);

      for (const u of matchedUsers) {
        if (u.lastStreamDay === todayKey) continue;
        const nextStreak = u.lastStreamDay === yesterdayKey ? u.streamStreakDays + 1 : 1;
        await db
          .update(schema.users)
          .set({ streamStreakDays: nextStreak, lastStreamDay: todayKey, updatedAt: now })
          .where(eq(schema.users.id, u.id));

        const milestonePack =
          nextStreak === 3
            ? { code: "BASIC_PACK", label: "Racha de 3 directos · Pack Táctico Básico" }
            : nextStreak === 5
              ? { code: "PREMIUM_PACK", label: "Racha de 5 directos · Pack División Platino" }
              : nextStreak > 0 && nextStreak % 7 === 0
                ? { code: "SPECIAL_PACK", label: `Racha de ${nextStreak} directos · Pack Élite Diamante` }
                : null;

        if (milestonePack) {
          await db
            .insert(schema.userPackVouchers)
            .values({
              userId: u.id,
              voucherType: "EVENT_REWARD",
              label: milestonePack.label,
              allowedPackCodes: [milestonePack.code],
              source: "EVENT",
              idempotencyKey: `streak:${u.id}:${todayKey}:${nextStreak}`,
            })
            .onConflictDoNothing();
        }
      }
    }

    return {
      isLive: true,
      bucketKey: input.bucketKey,
      rewardGutocoins: 0,
      intervalMinutes: input.minutesDelta,
      eligibleRegisteredCount: matchedUsers.length,
      rewardedCount: matchedUsers.length,
      alreadyCreditedCount: 0,
    };
  }

  let rewardedCount = 0;
  let alreadyCreditedCount = 0;

  for (const user of matchedUsers) {
    const credited = await db.transaction(async (tx) => {
      const res = await applyWalletLedgerEntryTx(tx, {
        userId: user.id,
        amount: rewardGutocoins,
        txType: "TWITCH_REWARD",
        reason: `Ver el directo de @${input.channelLogin} (+${rewardGutocoins} GC · ${intervalMinutes} min)`,
        referenceType: "TWITCH_WATCH_TIME",
        idempotencyKey: `watchtime:${user.id}:${input.bucketKey}`,
      });
      return !res.replayed;
    });

    if (credited) {
      rewardedCount += 1;
    } else {
      alreadyCreditedCount += 1;
    }
  }

  return {
    isLive: true,
    bucketKey: input.bucketKey,
    rewardGutocoins,
    intervalMinutes,
    eligibleRegisteredCount: matchedUsers.length,
    rewardedCount,
    alreadyCreditedCount,
  };
}
