import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { getWalletSnapshotService } from "@/modules/economy/application/economy.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const wallet = await getWalletSnapshotService(auth.user.id);
    return apiOk({ wallet }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
