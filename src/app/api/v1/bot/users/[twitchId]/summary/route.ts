import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { NotFoundError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";

/**
 * Server-to-server endpoint for Twitch chat bots (!saldo, !album, !stats).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ twitchId: string }> },
) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const { twitchId } = await context.params;
    const db = getDb();

    const rows = await db
      .select({
        username: schema.users.username,
        displayName: schema.users.displayName,
        level: schema.users.level,
        balance: schema.walletAccounts.balance,
        uniqueCardsCount: schema.userStats.uniqueCardsCount,
        legendaryCardsCount: schema.userStats.legendaryCardsCount,
        packsOpenedCount: schema.userStats.packsOpenedCount,
        albumCompletionBps: schema.userStats.albumCompletionBps,
      })
      .from(schema.users)
      .leftJoin(schema.walletAccounts, eq(schema.walletAccounts.userId, schema.users.id))
      .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
      .where(eq(schema.users.twitchId, twitchId.trim()))
      .limit(1);

    const user = rows[0];
    if (!user) {
      throw new NotFoundError("Usuario todavía no registrado en VALORANT COLLECTION.");
    }

    const balance = user.balance ?? 0;
    const unique = user.uniqueCardsCount ?? 0;
    const legendaries = user.legendaryCardsCount ?? 0;
    const completionPct = Number(((user.albumCompletionBps ?? 0) / 100).toFixed(1));
    const baseUrl = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

    const chatMessage = `@${user.displayName} (Nivel ${user.level}) | Saldo: ${balance} GC | Cartas únicas: ${unique} (${completionPct}% álbum, ${legendaries} legendarias) → ${baseUrl}/profile/${user.username}`;

    return apiOk(
      {
        username: user.username,
        displayName: user.displayName,
        level: user.level,
        balance,
        uniqueCardsCount: unique,
        legendaryCardsCount: legendaries,
        packsOpenedCount: user.packsOpenedCount ?? 0,
        albumCompletionPct: completionPct,
        chatMessage,
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
