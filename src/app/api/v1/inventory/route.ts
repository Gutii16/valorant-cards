import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { getUserInventoryService } from "@/modules/inventory/application/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await getUserInventoryService(auth.user.id, {
      category: sp.get("category") ?? undefined,
      rarity: sp.get("rarity") ?? undefined,
      duplicatesOnly: sp.get("duplicatesOnly") ?? undefined,
      q: sp.get("q") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      order: sp.get("order") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    return apiOk(
      {
        summary: result.summary,
        items: result.items,
      },
      { requestId: getRequestId(request), pagination: result.pagination },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
