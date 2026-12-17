import { apiOk, getRequestId } from "@/lib/http/response";
import { publicEnv } from "@/lib/env";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return apiOk(
    {
      status: "ok",
      app: publicEnv.NEXT_PUBLIC_APP_NAME,
      community: publicEnv.NEXT_PUBLIC_COMMUNITY_NAME,
      timestamp: new Date().toISOString(),
    },
    { requestId },
  );
}
