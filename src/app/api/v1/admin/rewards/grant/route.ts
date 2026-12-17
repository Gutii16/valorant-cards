import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminGrantCardRewardSchema } from "@/modules/admin/domain/schemas";
import { grantCardRewardAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminGrantCardRewardSchema.parse(await request.json());
    const result = await grantCardRewardAdmin(body, audit);
    return apiOk(result, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
