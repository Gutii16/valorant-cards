import { and, asc, eq, gt, inArray, notLike } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";

export interface BotWebPullAlert {
  id: string;
  rarityCode: "EPIC" | "LEGENDARY";
  chatMessage: string;
}

/**
 * Polling endpoint for twitch-bot so EPIC & LEGENDARY pulls opened on the web app
 * (not via !pack) are also announced live in Twitch chat.
 */
export async function GET(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    const lookbackSince = new Date(Date.now() - 45_000);
    const db = getDb();

    const rows = await db
      .select({
        itemId: schema.packOpeningItems.id,
        wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
        collectorDisplayName: schema.users.displayName,
        cardName: schema.cards.name,
        rarityCode: schema.rarities.code,
        rarityName: schema.rarities.name,
      })
      .from(schema.packOpeningItems)
      .innerJoin(
        schema.packOpenings,
        eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id),
      )
      .innerJoin(schema.users, eq(schema.packOpenings.userId, schema.users.id))
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
      .where(
        and(
          gt(schema.packOpenings.openedAt, lookbackSince),
          notLike(schema.packOpenings.idempotencyKey, "bot:%"),
          inArray(schema.rarities.code, ["EPIC", "LEGENDARY"]),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt))
      .limit(10);

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");

    const alerts: BotWebPullAlert[] = rows.map((r) => {
      const isLegendary = r.rarityCode === "LEGENDARY";
      const newBadge = r.wasNewDiscovery ? " (¡NUEVA!)" : "";
      return {
        id: r.itemId,
        rarityCode: isLegendary ? "LEGENDARY" : "EPIC",
        chatMessage: isLegendary
          ? `👑 ¡LEGENDARIA EN LA WEB! @${r.collectorDisplayName} acaba de sacar 🟡 ${r.cardName} (${r.rarityName})${newBadge} → ${cleanHost}`
          : `✨ ¡ÉPICA EN LA WEB! @${r.collectorDisplayName} acaba de sacar 🟣 ${r.cardName} (${r.rarityName})${newBadge} → ${cleanHost}`,
      };
    });

    return apiOk(
      { alerts },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
