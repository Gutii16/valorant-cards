import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { apiError, apiOk } from "@/lib/http/response";
import {
  DEFAULT_CLOSE_AT_TIME,
  getMadridDateAndCloseTimestamp,
  getMaintenanceModeConfig,
  invalidateMaintenanceCache,
  MAINTENANCE_SETTING_KEY,
} from "@/lib/site-config/maintenance";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { recordAuditLog } from "@/modules/admin/infrastructure/audit.repository";
import { syncDiscordSiteStatusNotification } from "@/modules/twitch/infrastructure/discord-webhook";

const maintenanceSchema = z.object({
  enabled: z.boolean(),
  onlyWhenLive: z.boolean().optional(),
  closeTimerEnabled: z.boolean().optional(),
  closeAtTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Formato de hora inválido (HH:MM).")
    .optional(),
  reopenToday: z.boolean().optional(),
  message: z
    .string()
    .trim()
    .min(5, "El mensaje debe tener al menos 5 caracteres.")
    .max(300)
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = maintenanceSchema.parse(await request.json());

    const closeAtTime = body.closeAtTime ?? DEFAULT_CLOSE_AT_TIME;
    const { madridDate } = getMadridDateAndCloseTimestamp(closeAtTime);

    const payload = {
      enabled: body.enabled,
      onlyWhenLive: body.onlyWhenLive ?? false,
      closeTimerEnabled: body.closeTimerEnabled ?? true,
      closeAtTime,
      reopenedDate: body.reopenToday ? madridDate : null,
      message:
        body.message ??
        "Estamos actualizando GUTACREW CARDS | TACTICAL FAN COLLECTION con nuevas mejoras. ¡Volvemos enseguida!",
    };

    const db = getDb();
    await db.transaction(async (tx) => {
      await tx
        .insert(schema.systemSettings)
        .values({
          key: MAINTENANCE_SETTING_KEY,
          value: payload,
          description: "Activa o desactiva el modo mantenimiento global desde el panel /admin",
          updatedBy: audit.actorUserId,
        })
        .onConflictDoUpdate({
          target: schema.systemSettings.key,
          set: {
            value: payload,
            updatedBy: audit.actorUserId,
            updatedAt: new Date(),
          },
        });

      await recordAuditLog(
        {
          actorUserId: audit.actorUserId,
          action: "MAINTENANCE_TOGGLE",
          entityType: "SYSTEM_SETTING",
          entityId: MAINTENANCE_SETTING_KEY,
          reason: body.enabled
            ? "Modo mantenimiento ACTIVADO desde /admin"
            : "Modo mantenimiento DESACTIVADO desde /admin",
          afterState: payload,
          ipHash: audit.ipHash,
          requestId,
        },
        tx,
      );
    });

    invalidateMaintenanceCache();
    const effective = await getMaintenanceModeConfig();

    // Notify Discord automatically if effective ONLINE/OFFLINE state changed
    void syncDiscordSiteStatusNotification(
      {
        isOnline: !effective.enabled,
        reason: effective.reason,
        closeAtTime: effective.closeTimerEnabled ? effective.closeAtTime : null,
      },
      { forceOnFirstRun: true },
    );

    return apiOk({ ...payload, effective }, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
