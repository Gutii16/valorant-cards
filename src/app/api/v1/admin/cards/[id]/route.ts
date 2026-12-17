import { type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminUpdateCardSchema } from "@/modules/admin/domain/schemas";
import {
  softDeleteCardAdmin,
  updateCardAdmin,
} from "@/modules/admin/infrastructure/admin.repository";

const uuidSchema = z.string().uuid("ID de carta inválido");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const cardId = uuidSchema.parse(id);
    const body = adminUpdateCardSchema.parse(await request.json());
    const card = await updateCardAdmin(cardId, body, audit);
    return apiOk({ card }, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const cardId = uuidSchema.parse(id);
    const reason =
      request.nextUrl.searchParams.get("reason")?.trim() ||
      "Eliminación lógica desde panel de administración";
    const result = await softDeleteCardAdmin(cardId, reason, audit);
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
