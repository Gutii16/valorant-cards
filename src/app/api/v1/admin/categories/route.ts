import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreateCategorySchema } from "@/modules/admin/domain/schemas";
import { createCategoryAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateCategorySchema.parse(await request.json());
    const category = await createCategoryAdmin(body, audit);
    return apiOk({ category }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
