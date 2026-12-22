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
  rarityCode: string;
  chatMessage: string;
}

const RARITY_DOT: Record<string, string> = {
  LEGENDARY: "🟡",
  EPIC: "🟣",
  RARE: "🔵",
  UNCOMMON: "🟢",
  COMMON: "⚪",
};

/**
 * Polling endpoint for twitch-bot so ALL packs opened directly on the web app
 * (not via !pack) are announced live in Twitch chat while the stream is LIVE.
 * Grouped 1 message per pack opening to keep chat clean and readable.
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

    // Only announce web openings in Twitch chat while the channel is LIVE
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
        openingId: schema.packOpenings.id,
        slotIndex: schema.packOpeningItems.slotIndex,
        wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
        collectorDisplayName: schema.users.displayName,
        packName: schema.packs.name,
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
      .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
      .where(
        and(
          gt(schema.packOpenings.openedAt, lookbackSince),
          notLike(schema.packOpenings.idempotencyKey, "bot:%"),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt), asc(schema.packOpeningItems.slotIndex))
      .limit(80);

    const grouped = new Map<
      string,
      {
        openingId: string;
        collectorDisplayName: string;
        packName: string;
        items: Array<{
          cardName: string;
          rarityCode: string;
          rarityName: string;
          wasNewDiscovery: boolean;
        }>;
      }
    >();

    for (const r of rows) {
      const existing = grouped.get(r.openingId);
      const item = {
        cardName: r.cardName,
        rarityCode: r.rarityCode,
        rarityName: r.rarityName,
        wasNewDiscovery: r.wasNewDiscovery,
      };
      if (existing) {
        existing.items.push(item);
      } else {
        grouped.set(r.openingId, {
          openingId: r.openingId,
          collectorDisplayName: r.collectorDisplayName,
          packName: r.packName,
          items: [item],
        });
      }
    }

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");

    const alerts: BotWebPullAlert[] = Array.from(grouped.values()).map((pack) => {
      const hasLegendary = pack.items.some((i) => i.rarityCode === "LEGENDARY");
      const hasEpic = pack.items.some((i) => i.rarityCode === "EPIC");
      const newCount = pack.items.filter((i) => i.wasNewDiscovery).length;
      const newTag =
        newCount === 0
          ? "Repetidas"
          : newCount === 1
            ? "✨ 1 nueva"
            : `✨ ${newCount} nuevas`;

      const cardsSummary = pack.items
        .slice(0, 5)
        .map((i) => {
          const dot = RARITY_DOT[i.rarityCode] ?? "⚪";
          const isHighlight = i.rarityCode === "LEGENDARY" || i.rarityCode === "EPIC";
          return isHighlight ? `${dot} ${i.cardName} (${i.rarityName})` : `${dot} ${i.cardName}`;
        })
        .join(" · ");

      const prefix = hasLegendary ? "👑" : hasEpic ? "✨" : "🌐";
      const rawMsg = `${prefix} @${pack.collectorDisplayName} abrió ${pack.packName} en la web: ${cardsSummary} | ${newTag} → ${cleanHost}`;

      return {
        id: pack.openingId,
        rarityCode: hasLegendary ? "LEGENDARY" : hasEpic ? "EPIC" : "COMMON",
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
