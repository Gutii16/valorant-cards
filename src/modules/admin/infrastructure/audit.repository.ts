import { getDb, schema, type AppDatabase } from "@/lib/db/client";
import type { AuditLogInput } from "@/modules/admin/domain/types";

type DbTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export async function recordAuditLog(
  input: AuditLogInput,
  txOrDb: DbTx | AppDatabase = getDb(),
): Promise<void> {
  await txOrDb.insert(schema.auditLogs).values({
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    reason: input.reason ?? null,
    beforeState: input.beforeState ?? null,
    afterState: input.afterState ?? null,
    ipHash: input.ipHash ?? null,
    requestId: input.requestId ?? null,
  });
}
