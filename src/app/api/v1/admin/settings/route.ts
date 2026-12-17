import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { invalidateCreatorConfigCache } from "@/lib/site-config";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminUpdateSettingSchema } from "@/modules/admin/domain/schemas";
import { updateSystemSettingAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function PUT(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminUpdateSettingSchema.parse(await request.json());
    const result = await updateSystemSettingAdmin(body, audit);
    invalidateCreatorConfigCache();
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
