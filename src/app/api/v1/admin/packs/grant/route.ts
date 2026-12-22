import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { NotFoundError } from "@/lib/http/errors";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { recordAuditLog } from "@/modules/admin/infrastructure/audit.repository";

const ALL_PACK_CODES = [
  "BASIC_PACK",
  "PREMIUM_PACK",
  "SPECIAL_PACK",
  "EVENT_PACK",
  "LEGENDARY_PACK",
  "RADIANT_PACK",
] as const;

const STANDARD_3_PACK_CODES = ["BASIC_PACK", "PREMIUM_PACK", "SPECIAL_PACK"] as const;
const ELITE_3_PACK_CODES = ["EVENT_PACK", "LEGENDARY_PACK", "RADIANT_PACK"] as const;

const grantPacksSchema = z.object({
  userIds: z.array(z.string().uuid("ID de usuario inválido.")).min(1).max(200),
  packCode: z.enum(["ANY", "STANDARD_3", "ELITE_3", ...ALL_PACK_CODES]),
  quantity: z.number().int().min(1).max(50),
  reason: z.string().trim().min(3, "Indica un motivo (mínimo 3 caracteres).").max(200),
});

const PACK_DISPLAY_NAMES: Record<string, string> = {
  ANY: "Pack a elegir (cualquier calidad)",
  STANDARD_3: "Pack a elegir (Básico, Premium o Especial)",
  ELITE_3: "Pack Élite a elegir (GutaCrew, Legendario o Supremo)",
  BASIC_PACK: "Pack Táctico Básico",
  PREMIUM_PACK: "Pack Operativo Premium",
  SPECIAL_PACK: "Pack Protocolo Especial",
  EVENT_PACK: "Pack de Evento GutaCrew",
  LEGENDARY_PACK: "Pack Carmesí Legendario",
  RADIANT_PACK: "Pack Radiante Supremo",
};

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = grantPacksSchema.parse(await request.json());
    const uniqueUserIds = Array.from(new Set(body.userIds));

    const db = getDb();
    const result = await db.transaction(async (tx) => {
      const existingUsers = await tx
        .select({
          id: schema.users.id,
          username: schema.users.username,
          displayName: schema.users.displayName,
        })
        .from(schema.users)
        .where(inArray(schema.users.id, uniqueUserIds));

      if (existingUsers.length === 0) {
        throw new NotFoundError("No se encontraron usuarios válidos para entregar los packs.");
      }

      const allowedPackCodes =
        body.packCode === "ANY"
          ? [...ALL_PACK_CODES]
          : body.packCode === "STANDARD_3"
            ? [...STANDARD_3_PACK_CODES]
            : body.packCode === "ELITE_3"
              ? [...ELITE_3_PACK_CODES]
              : [body.packCode];
      const packLabel = PACK_DISPLAY_NAMES[body.packCode] ?? body.packCode;
      const batchId = randomUUID();

      const rowsToInsert: Array<typeof schema.userPackVouchers.$inferInsert> = [];
      for (const user of existingUsers) {
        for (let i = 0; i < body.quantity; i += 1) {
          rowsToInsert.push({
            userId: user.id,
            voucherType: "ADMIN_GIFT",
            label: `Regalo Admin · ${packLabel} (${body.reason})`,
            allowedPackCodes,
            source: "ADMIN",
            idempotencyKey: `admin-grant:${batchId}:${user.id}:${i + 1}`,
          });
        }
      }

      await tx.insert(schema.userPackVouchers).values(rowsToInsert);

      await recordAuditLog(
        {
          actorUserId: audit.actorUserId,
          action: "PACK_GRANT",
          entityType: "USER_PACK_VOUCHER",
          entityId: batchId,
          reason: body.reason,
          afterState: {
            packCode: body.packCode,
            quantityPerUser: body.quantity,
            totalVouchersGranted: rowsToInsert.length,
            recipients: existingUsers.map((u) => ({
              id: u.id,
              username: u.username,
            })),
          },
          ipHash: audit.ipHash,
          requestId,
        },
        tx,
      );

      return {
        batchId,
        packCode: body.packCode,
        packLabel,
        quantityPerUser: body.quantity,
        recipientsCount: existingUsers.length,
        totalVouchersGranted: rowsToInsert.length,
        recipients: existingUsers.map((u) => u.username),
      };
    });

    return apiOk(result, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
