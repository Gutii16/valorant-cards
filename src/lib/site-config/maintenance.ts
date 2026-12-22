import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { AppError } from "@/lib/http/errors";
import { isTwitchChannelLive } from "@/modules/twitch/application/watch-time.service";

export const MAINTENANCE_SETTING_KEY = "maintenance_mode";
export const MADRID_TIMEZONE = "Europe/Madrid";
export const DEFAULT_CLOSE_AT_TIME = "23:59";

export const DEFAULT_TWITCH_CHANNEL = (
  process.env.TWITCH_CHANNEL?.trim() || "gutaardo16_"
)
  .toLowerCase()
  .replace(/^#/, "")
  .replace(/^@/, "");

export const STREAM_OFFLINE_MESSAGE =
  "La web solo está disponible mientras @gutaardo16_ está en directo en Twitch. ¡Pásate por el stream para abrir tus packs y completar tu álbum!";

export interface MaintenanceModeConfig {
  enabled: boolean;
  onlyWhenLive: boolean;
  closeTimerEnabled: boolean;
  closeAtTime: string;
  closesAtIso: string | null;
  reason: "MANUAL" | "STREAM_OFFLINE" | "SCHEDULED_CLOSE" | null;
  message: string;
}

const DEFAULT_MAINTENANCE: MaintenanceModeConfig = {
  enabled: false,
  onlyWhenLive: false,
  closeTimerEnabled: true,
  closeAtTime: DEFAULT_CLOSE_AT_TIME,
  closesAtIso: null,
  reason: null,
  message:
    "Estamos actualizando GUTACREW CARDS | VALORANT FAN COLLECTION con nuevas mejoras. ¡Volvemos enseguida!",
};

let cachedMaintenance: { value: MaintenanceModeConfig; expiresAt: number } | null = null;

export function invalidateMaintenanceCache() {
  cachedMaintenance = null;
}

/**
 * Returns today's date string ("YYYY-MM-DD") and current minutes since midnight in Europe/Madrid,
 * plus the exact UTC timestamp (ms) corresponding to `closeAtTime` ("HH:MM") today in Europe/Madrid.
 */
export function getMadridDateAndCloseTimestamp(
  closeAtTime: string,
  now: Date = new Date(),
): {
  madridDate: string;
  closeTimestampMs: number;
  nowMs: number;
} {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(closeAtTime.trim());
  const targetHour = match ? Number.parseInt(match[1]!, 10) : 23;
  const targetMinute = match ? Number.parseInt(match[2]!, 10) : 59;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MADRID_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const curHour = Number.parseInt(getPart("hour"), 10) % 24;
  const curMin = Number.parseInt(getPart("minute"), 10);
  const curSec = Number.parseInt(getPart("second"), 10);

  const curSecondsOfDay = curHour * 3600 + curMin * 60 + curSec;
  const targetSecondsOfDay = targetHour * 3600 + targetMinute * 60;
  const deltaSeconds = targetSecondsOfDay - curSecondsOfDay;

  const nowMs = now.getTime();
  return {
    madridDate: `${year}-${month}-${day}`,
    closeTimestampMs: nowMs + deltaSeconds * 1000,
    nowMs,
  };
}

export async function getMaintenanceModeConfig(): Promise<MaintenanceModeConfig> {
  const now = Date.now();
  if (cachedMaintenance && cachedMaintenance.expiresAt > now) {
    return cachedMaintenance.value;
  }

  let manualEnabled = false;
  let onlyWhenLive = false;
  let closeTimerEnabled = true;
  let closeAtTime = DEFAULT_CLOSE_AT_TIME;
  let reopenedDate: string | null = null;
  let manualMessage = DEFAULT_MAINTENANCE.message;

  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, MAINTENANCE_SETTING_KEY))
      .limit(1);

    const raw = rows[0]?.value as
      | {
          enabled?: unknown;
          onlyWhenLive?: unknown;
          closeTimerEnabled?: unknown;
          closeAtTime?: unknown;
          reopenedDate?: unknown;
          message?: unknown;
        }
      | undefined;

    manualEnabled = raw?.enabled === true;
    onlyWhenLive = raw?.onlyWhenLive === true;
    closeTimerEnabled = raw?.closeTimerEnabled !== false;
    if (typeof raw?.closeAtTime === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(raw.closeAtTime)) {
      closeAtTime = raw.closeAtTime;
    }
    if (typeof raw?.reopenedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.reopenedDate)) {
      reopenedDate = raw.reopenedDate;
    }
    if (typeof raw?.message === "string" && raw.message.trim().length > 0) {
      manualMessage = raw.message.trim().slice(0, 300);
    }
  } catch {
    // Fall back to defaults if DB is unreachable
  }

  if (manualEnabled) {
    const parsed: MaintenanceModeConfig = {
      enabled: true,
      onlyWhenLive,
      closeTimerEnabled,
      closeAtTime,
      closesAtIso: null,
      reason: "MANUAL",
      message: manualMessage,
    };
    cachedMaintenance = { value: parsed, expiresAt: now + 10_000 };
    return parsed;
  }

  const needsLiveCheck = onlyWhenLive || closeTimerEnabled;
  const isLive = needsLiveCheck ? await isTwitchChannelLive(DEFAULT_TWITCH_CHANNEL) : false;

  if (onlyWhenLive && !isLive) {
    const parsed: MaintenanceModeConfig = {
      enabled: true,
      onlyWhenLive: true,
      closeTimerEnabled,
      closeAtTime,
      closesAtIso: null,
      reason: "STREAM_OFFLINE",
      message: STREAM_OFFLINE_MESSAGE,
    };
    cachedMaintenance = { value: parsed, expiresAt: now + 15_000 };
    return parsed;
  }

  // Scheduled closing timer (always visible on screen when enabled; auto-closes at closeAtTime)
  if (closeTimerEnabled) {
    const { madridDate, closeTimestampMs, nowMs } = getMadridDateAndCloseTimestamp(closeAtTime);
    const wasReopenedToday = reopenedDate === madridDate;

    if (!wasReopenedToday && nowMs >= closeTimestampMs) {
      const parsed: MaintenanceModeConfig = {
        enabled: true,
        onlyWhenLive,
        closeTimerEnabled: true,
        closeAtTime,
        closesAtIso: null,
        reason: "SCHEDULED_CLOSE",
        message: `La sesión de hoy ha cerrado a las ${closeAtTime} (hora de España). ¡Gracias por pasarte por el directo de @gutaardo16_, nos vemos en el próximo!`,
      };
      cachedMaintenance = { value: parsed, expiresAt: now + 10_000 };
      return parsed;
    }

    // If reopened manually after today's closing time, aim countdown at tomorrow's closing time
    const nextCloseMs = nowMs < closeTimestampMs ? closeTimestampMs : closeTimestampMs + 86_400_000;
    const parsed: MaintenanceModeConfig = {
      enabled: false,
      onlyWhenLive,
      closeTimerEnabled: true,
      closeAtTime,
      closesAtIso: new Date(nextCloseMs).toISOString(),
      reason: null,
      message: manualMessage,
    };
    cachedMaintenance = { value: parsed, expiresAt: now + 10_000 };
    return parsed;
  }

  const parsed: MaintenanceModeConfig = {
    enabled: false,
    onlyWhenLive,
    closeTimerEnabled,
    closeAtTime,
    closesAtIso: null,
    reason: null,
    message: manualMessage,
  };
  cachedMaintenance = { value: parsed, expiresAt: now + 15_000 };
  return parsed;
}

/**
 * Prevents starting new pack openings when maintenance / scheduled close is active
 * (ADMINs remain exempt), returning a friendly reassuring message that packs & balance are safe.
 */
export async function assertSiteAvailableForPackAction(isAdminUser: boolean): Promise<void> {
  if (isAdminUser) return;
  const maintenance = await getMaintenanceModeConfig();
  if (maintenance.enabled) {
    throw new AppError(
      "La página acaba de entrar en modo mantenimiento y no está disponible ahora mismo. No te preocupes: tus packs y saldo están a salvo y podrás abrirlos más tarde cuando vuelva a estar online.",
      "INTERNAL_ERROR",
      503,
    );
  }
}
