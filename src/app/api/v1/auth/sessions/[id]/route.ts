import { type NextRequest } from "next/server";
import { z } from "zod";
import { NotFoundError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";

const sessionIdSchema = z.string().uuid("ID de sesión inválido");

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    const { id } = await context.params;
    const sessionId = sessionIdSchema.parse(id);

    // Anti-IDOR: only revokes if owned by auth.user.id
    const revoked = await authRepository.revokeSessionById(sessionId, auth.user.id);
    if (!revoked) {
      throw new NotFoundError("Sesión no encontrada o ya revocada");
    }

    return apiOk({ revoked: true, sessionId }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
