import { type NextRequest } from "next/server";
import { z } from "zod";
import { ForbiddenError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { deleteUserProfileAtomically } from "@/modules/users/infrastructure/delete-user.repository";

const uuidSchema = z.string().uuid("ID de usuario inválido.");

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const { id } = await context.params;

    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      throw new ValidationError("ID de usuario inválido.");
    }

    if (parsedId.data === audit.actorUserId) {
      throw new ForbiddenError("No puedes eliminar tu propia cuenta de administrador.");
    }

    let reason = "Eliminación de perfil desde el panel de administración";
    try {
      const body = (await request.json()) as { reason?: unknown };
      if (typeof body?.reason === "string" && body.reason.trim().length >= 3) {
        reason = body.reason.trim().slice(0, 240);
      }
    } catch {
      // Optional JSON body
    }

    const result = await deleteUserProfileAtomically({
      targetUserId: parsedId.data,
      actorUserId: audit.actorUserId,
      reason,
      ipHash: audit.ipHash,
      requestId,
      forbidDeletingAdmin: true,
    });

    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
