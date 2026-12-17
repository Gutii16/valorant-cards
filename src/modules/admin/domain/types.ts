// Domain boundary for Administration & Audit Logging (expanded in Phase 6)
export interface AuditLogInput {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  ipHash?: string | null;
  requestId?: string | null;
}
