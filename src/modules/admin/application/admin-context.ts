import { getServerEnv } from "@/lib/env";
import { getRequestId } from "@/lib/http/response";
import { hashIpAddress } from "@/lib/security/crypto";
import { assertSameOrigin, extractClientIp } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAdmin } from "@/modules/auth/application/guards";
import type { AdminAuditContext } from "@/modules/admin/infrastructure/admin.repository";

export async function authorizeAdminMutation(
  request: Request,
): Promise<{ audit: AdminAuditContext; requestId: string }> {
  assertSameOrigin(request);
  const auth = await requireApiAdmin();
  mutationRateLimiter.consume(`admin:${auth.user.id}`);

  const env = getServerEnv();
  const requestId = getRequestId(request);
  const ipHash = hashIpAddress(extractClientIp(request), env.SESSION_SECRET);

  return {
    requestId,
    audit: {
      actorUserId: auth.user.id,
      ipHash,
      requestId,
    },
  };
}
