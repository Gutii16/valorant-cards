import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminUpdateUserSchema } from "@/modules/admin/domain/schemas";
import { updateUserAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function PATCH(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminUpdateUserSchema.parse(await request.json());
    const result = await updateUserAdmin(body, audit);
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
