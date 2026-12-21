import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";
import { isTwitchChannelLive } from "@/modules/twitch/application/watch-time.service";

export const MAINTENANCE_SETTING_KEY = "maintenance_mode";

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
  reason: "MANUAL" | "STREAM_OFFLINE" | null;
  message: string;
}

const DEFAULT_MAINTENANCE: MaintenanceModeConfig = {
  enabled: false,
  onlyWhenLive: false,
  reason: null,
  message:
    "Estamos actualizando VALORANT COLLECTION | GUTACREW con nuevas mejoras. ¡Volvemos enseguida!",
};

let cachedMaintenance: { value: MaintenanceModeConfig; expiresAt: number } | null = null;

export function invalidateMaintenanceCache() {
  cachedMaintenance = null;
}

export async function getMaintenanceModeConfig(): Promise<MaintenanceModeConfig> {
  const now = Date.now();
  if (cachedMaintenance && cachedMaintenance.expiresAt > now) {
    return cachedMaintenance.value;
  }

  let manualEnabled = false;
  let onlyWhenLive = false;
  let manualMessage = DEFAULT_MAINTENANCE.message;

  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, MAINTENANCE_SETTING_KEY))
      .limit(1);

    const raw = rows[0]?.value as
      | { enabled?: unknown; onlyWhenLive?: unknown; message?: unknown }
      | undefined;

    manualEnabled = raw?.enabled === true;
    onlyWhenLive = raw?.onlyWhenLive === true; // default: false (100% manual UP/DOWN control from /admin)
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
      reason: "MANUAL",
      message: manualMessage,
    };
    cachedMaintenance = { value: parsed, expiresAt: now + 10_000 };
    return parsed;
  }

  if (onlyWhenLive) {
    const isLive = await isTwitchChannelLive(DEFAULT_TWITCH_CHANNEL);
    if (!isLive) {
      const parsed: MaintenanceModeConfig = {
        enabled: true,
        onlyWhenLive: true,
        reason: "STREAM_OFFLINE",
        message: STREAM_OFFLINE_MESSAGE,
      };
      cachedMaintenance = { value: parsed, expiresAt: now + 15_000 };
      return parsed;
    }
  }

  const parsed: MaintenanceModeConfig = {
    enabled: false,
    onlyWhenLive,
    reason: null,
    message: manualMessage,
  };
  cachedMaintenance = { value: parsed, expiresAt: now + 15_000 };
  return parsed;
}
