import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { listPackOpeningsService } from "@/modules/packs/application/packs.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const result = await listPackOpeningsService(auth.user.id, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    return apiOk(
      { openings: result.items },
      { requestId: getRequestId(request), pagination: result.pagination },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
