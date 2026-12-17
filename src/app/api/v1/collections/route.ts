import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { listPublicCollectionsService } from "@/modules/collections/application/collections.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await getCurrentAuthContext();
    const collections = await listPublicCollectionsService(auth?.user.id ?? null);
    return apiOk({ collections }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
