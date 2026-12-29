import { type NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { sendDiscordWeeklyLeaderboard } from "@/modules/twitch/infrastructure/discord-webhook";

export async function POST(request: NextRequest) {
  try {
    const { requestId } = await authorizeAdminMutation(request);
    const result = await sendDiscordWeeklyLeaderboard({
      referenceDate: new Date(),
    });
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
