import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getAdminOverviewSnapshot } from "@/modules/admin/infrastructure/admin.repository";
import { requireApiAdmin } from "@/modules/auth/application/guards";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin();
    const overview = await getAdminOverviewSnapshot();
    return apiOk(overview, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
