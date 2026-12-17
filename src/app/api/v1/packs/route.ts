import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { listAvailablePacksService } from "@/modules/packs/application/packs.service";

export async function GET(request: NextRequest) {
  try {
    const packs = await listAvailablePacksService();
    return apiOk(
      { packs },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
