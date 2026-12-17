import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreateCollectionSchema } from "@/modules/admin/domain/schemas";
import { createCollectionAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateCollectionSchema.parse(await request.json());
    const collection = await createCollectionAdmin(body, audit);
    return apiOk({ collection }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
