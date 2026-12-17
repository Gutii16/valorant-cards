import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { getCollectionDetailService } from "@/modules/collections/application/collections.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const auth = await getCurrentAuthContext();
    const detail = await getCollectionDetailService(id, auth?.user.id ?? null);
    return apiOk(detail, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
