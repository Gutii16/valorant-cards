import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreatePackSchema } from "@/modules/admin/domain/schemas";
import { createPackAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreatePackSchema.parse(await request.json());
    const pack = await createPackAdmin(body, audit);
    return apiOk({ pack }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
