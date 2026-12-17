import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { adminCreateEventSchema } from "@/modules/admin/domain/schemas";
import { createEventAdmin } from "@/modules/admin/infrastructure/admin.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateEventSchema.parse(await request.json());
    const event = await createEventAdmin(body, audit);
    return apiOk({ event }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
