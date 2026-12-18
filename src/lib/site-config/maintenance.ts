import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";

export const MAINTENANCE_SETTING_KEY = "maintenance_mode";

export interface MaintenanceModeConfig {
  enabled: boolean;
  message: string;
}

const DEFAULT_MAINTENANCE: MaintenanceModeConfig = {
  enabled: false,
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

  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, MAINTENANCE_SETTING_KEY))
      .limit(1);

    const raw = rows[0]?.value as { enabled?: unknown; message?: unknown } | undefined;
    const parsed: MaintenanceModeConfig = {
      enabled: raw?.enabled === true,
      message:
        typeof raw?.message === "string" && raw.message.trim().length > 0
          ? raw.message.trim().slice(0, 300)
          : DEFAULT_MAINTENANCE.message,
    };

    cachedMaintenance = { value: parsed, expiresAt: now + 10_000 };
    return parsed;
  } catch {
    return DEFAULT_MAINTENANCE;
  }
}
