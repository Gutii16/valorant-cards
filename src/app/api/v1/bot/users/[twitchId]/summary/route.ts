import { and, eq, isNull, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { PITY_HARD_CAP } from "@/modules/packs/domain/pack-engine";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";

/**
 * Server-to-server endpoint for Twitch chat bots (!album, !saldo, !stats).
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
    const displayNameHint = request.nextUrl.searchParams.get("displayName")?.trim();
    const db = getDb();

    const [rows, totalCatalogRows] = await Promise.all([
      db
        .select({
          username: schema.users.username,
          displayName: schema.users.displayName,
          level: schema.users.level,
          balance: schema.walletAccounts.balance,
          uniqueCardsCount: schema.userStats.uniqueCardsCount,
          legendaryCardsCount: schema.userStats.legendaryCardsCount,
          packsOpenedCount: schema.userStats.packsOpenedCount,
          albumCompletionBps: schema.userStats.albumCompletionBps,
          pityLegendaryCounter: schema.userStats.pityLegendaryCounter,
        })
        .from(schema.users)
        .leftJoin(schema.walletAccounts, eq(schema.walletAccounts.userId, schema.users.id))
        .leftJoin(schema.userStats, eq(schema.userStats.userId, schema.users.id))
        .where(eq(schema.users.twitchId, twitchId.trim()))
        .limit(1),
      db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.cards)
        .where(
          and(
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.cards.countsForMainAlbum, true),
          ),
        ),
    ]);

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");
    const totalMainCards = totalCatalogRows[0]?.count ?? 456;
    const user = rows[0];

    if (!user) {
      const mention = displayNameHint ? `@${displayNameHint} ` : "";
      return apiOk(
        {
          registered: false,
          chatMessage: `${mention}todavía no tienes cartas. Usa !pack para abrir tu primer sobre gratis → ${cleanHost}`,
        },
        { requestId: getRequestId(request) },
      );
    }

    const balance = user.balance ?? 0;
    const unique = user.uniqueCardsCount ?? 0;
    const legendaries = user.legendaryCardsCount ?? 0;
    const packsOpened = user.packsOpenedCount ?? 0;
    const pity = user.pityLegendaryCounter ?? 0;
    const completionPct = Number(((user.albumCompletionBps ?? 0) / 100).toFixed(1));

    const chatMessage = `@${user.displayName} 📘 Álbum: ${unique}/${totalMainCards} (${completionPct}%) · 🟡 ${legendaries} Leg · 🪙 ${balance} GC · Pity: ${pity}/${PITY_HARD_CAP} → ${cleanHost}/profile/${user.username}`;

    return apiOk(
      {
        registered: true,
        username: user.username,
        displayName: user.displayName,
        level: user.level,
        balance,
        uniqueCardsCount: unique,
        totalMainCards,
        legendaryCardsCount: legendaries,
        packsOpenedCount: packsOpened,
        pityLegendaryCounter: pity,
        pityHardCap: PITY_HARD_CAP,
        albumCompletionPct: completionPct,
        chatMessage,
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
