import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { getUserInventoryHistoryService } from "@/modules/inventory/application/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await getUserInventoryHistoryService(auth.user.id, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    return apiOk(
      { movements: result.items },
      { requestId: getRequestId(request), pagination: result.pagination },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
