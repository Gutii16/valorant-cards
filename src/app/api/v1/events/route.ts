import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { listEventsService } from "@/modules/events/application/events.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await getCurrentAuthContext();
    const events = await listEventsService(auth?.user.id ?? null);
    return apiOk({ events }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
