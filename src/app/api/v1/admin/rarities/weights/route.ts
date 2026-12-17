import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminUpdateRarityWeightsSchema } from "@/modules/admin/domain/schemas";
import { updateGlobalRarityWeightsAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function PUT(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminUpdateRarityWeightsSchema.parse(await request.json());
    const result = await updateGlobalRarityWeightsAdmin(body, audit);
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
