import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import {
  getCatalogMetadataService,
  listCatalogCardsService,
} from "@/modules/cards/application/cards.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const rawParams: Record<string, unknown> = {
      category: sp.get("category") ?? undefined,
      rarity: sp.get("rarity") ?? undefined,
      collection: sp.get("collection") ?? undefined,
      q: sp.get("q") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      order: sp.get("order") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    };

    const [{ items, pagination }, meta] = await Promise.all([
      listCatalogCardsService(rawParams),
      getCatalogMetadataService(),
    ]);

    return apiOk(
      {
        cards: items,
        categories: meta.categories,
        rarities: meta.rarities,
      },
      {
        requestId: getRequestId(request),
        pagination,
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
