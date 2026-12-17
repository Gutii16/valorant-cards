import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreateAchievementSchema } from "@/modules/admin/domain/schemas";
import { createAchievementAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateAchievementSchema.parse(await request.json());
    const achievement = await createAchievementAdmin(body, audit);
    return apiOk({ achievement }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
