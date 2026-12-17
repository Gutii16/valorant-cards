import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { getPersonalAlbumService } from "@/modules/collections/application/collections.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const rawQuery: Record<string, unknown> = {
      collection: sp.get("collection") ?? undefined,
      category: sp.get("category") ?? undefined,
      rarity: sp.get("rarity") ?? undefined,
      status: sp.get("status") ?? undefined,
      q: sp.get("q") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      order: sp.get("order") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    };

    const album = await getPersonalAlbumService(auth.user.id, rawQuery);
    return apiOk(
      {
        collections: album.collections,
        summary: album.summary,
        filteredSummary: album.filteredSummary,
        items: album.items,
      },
      {
        requestId: getRequestId(request),
        pagination: album.pagination,
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
