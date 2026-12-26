import { and, asc, eq, gt, notLike } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { DEFAULT_TWITCH_CHANNEL, getMaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";
import { isTwitchChannelLive } from "@/modules/twitch/application/watch-time.service";
import { syncDiscordSiteStatusNotification } from "@/modules/twitch/infrastructure/discord-webhook";

export interface BotWebPullAlert {
  id: string;
  rarityCode: "LEGENDARY";
  chatMessage: string;
}

/**
 * Polling endpoint for twitch-bot so ONLY LEGENDARY cards opened on the web app
 * (not the full pack and not lower rarities) are announced live in Twitch chat
 * while the stream is LIVE.
 */
export async function GET(request: NextRequest) {
  try {
    assertValidBotBearerToken(
      request.headers.get("authorization"),
      process.env.TWITCH_BOT_API_KEY ?? "",
    );

    // Always compute effective site ONLINE/OFFLINE state so the Twitch bot & Discord
    // can announce both manual toggles and automatic transitions (23:59 close / stream live).
    const maintenance = await getMaintenanceModeConfig();
    const siteStatus = {
      isOnline: !maintenance.enabled,
      reason: maintenance.reason,
      closeAtTime: maintenance.closeTimerEnabled ? maintenance.closeAtTime : null,
    };

    void syncDiscordSiteStatusNotification(siteStatus);

    // Only announce web Legendaries in Twitch chat while the channel is LIVE
    const isLive = await isTwitchChannelLive(DEFAULT_TWITCH_CHANNEL);
    if (!isLive) {
      return apiOk(
        { alerts: [] as BotWebPullAlert[], siteStatus },
        {
          requestId: getRequestId(request),
          headers: { "Cache-Control": "no-store, max-age=0" },
        },
      );
    }

    const lookbackSince = new Date(Date.now() - 45_000);
    const db = getDb();

    const rows = await db
      .select({
        itemId: schema.packOpeningItems.id,
        wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
        collectorDisplayName: schema.users.displayName,
        packName: schema.packs.name,
        cardName: schema.cards.name,
        categoryName: schema.cardCategories.name,
      })
      .from(schema.packOpeningItems)
      .innerJoin(
        schema.packOpenings,
        eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id),
      )
      .innerJoin(schema.users, eq(schema.packOpenings.userId, schema.users.id))
      .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
      .where(
        and(
          gt(schema.packOpenings.openedAt, lookbackSince),
          notLike(schema.packOpenings.idempotencyKey, "bot:%"),
          eq(schema.rarities.code, "LEGENDARY"),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt), asc(schema.packOpeningItems.slotIndex))
      .limit(20);

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");

    const alerts: BotWebPullAlert[] = rows.map((r) => {
      const newBadge = r.wasNewDiscovery ? " · ¡NUEVA!" : "";
      const rawMsg = `👑 ¡CARTA LEGENDARIA! @${r.collectorDisplayName} ha sacado 🟡 ${r.cardName} (${r.categoryName}) en ${r.packName} desde la web${newBadge} → ${cleanHost}`;
      return {
        id: r.itemId,
        rarityCode: "LEGENDARY",
        chatMessage: rawMsg.length > 460 ? `${rawMsg.slice(0, 457)}...` : rawMsg,
      };
    });

    return apiOk(
      { alerts, siteStatus },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
