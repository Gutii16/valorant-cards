import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { listUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
import { requireApiAuth } from "@/modules/auth/application/guards";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const achievements = await listUserAchievements(auth.user.id);
    return apiOk({ achievements }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
