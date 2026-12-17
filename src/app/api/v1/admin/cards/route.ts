import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreateCardSchema } from "@/modules/admin/domain/schemas";
import { createCardAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateCardSchema.parse(await request.json());
    const card = await createCardAdmin(body, audit);
    return apiOk({ card }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
