import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminEconomyAdjustSchema } from "@/modules/admin/domain/schemas";
import { adjustUserEconomyAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminEconomyAdjustSchema.parse(await request.json());
    const result = await adjustUserEconomyAdmin(body, audit);
    return apiOk(result, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
