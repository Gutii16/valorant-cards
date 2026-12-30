import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";

/**
 * Restores a user profile from the Admin Recycle Bin (clears deletion_requested_at, unbans, restores visibility).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    if (!isAdmin(auth.user)) {
      throw new ForbiddenError("Solo un administrador puede restaurar perfiles.");
    }
    const { id } = await context.params;
    const db = getDb();

    const updated = await db
      .update(schema.users)
      .set({
        deletionRequestedAt: null,
        isBanned: false,
        isProfilePublic: true,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, id))
      .returning({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
      });

    if (updated.length === 0) {
      throw new NotFoundError("Usuario no encontrado.");
    }

    return apiOk({ restored: true, user: updated[0] }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
