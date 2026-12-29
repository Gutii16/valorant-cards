import { handleSchedule } from "@vercel/schedules";
import { sendDiscordWeeklyLeaderboard } from "@/modules/twitch/infrastructure/discord-webhook";

export const POST = handleSchedule(async (metadata) => {
  const result = await sendDiscordWeeklyLeaderboard({
    executionId: metadata.executionId,
    referenceDate: metadata.scheduledAt,
  });

  console.info("[schedule:weekly-discord-leaderboard]", {
    name: metadata.name,
    executionId: metadata.executionId,
    scheduledAt: metadata.scheduledAt.toISOString(),
    ...result,
  });
});
