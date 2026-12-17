import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { getVisibleProfileByUsername } from "@/modules/users/application/profile.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string }> },
) {
  try {
    const { username } = await context.params;
    const viewer = await getCurrentAuthContext();
    const profile = await getVisibleProfileByUsername(username, viewer);

    return apiOk({ profile }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
