import { and, asc, eq, gt, inArray, notLike } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getMaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { assertValidBotBearerToken } from "@/modules/twitch/application/bot-pack.service";
import { syncDiscordSiteStatusNotification } from "@/modules/twitch/infrastructure/discord-webhook";

export interface BotWebPullAlert {
  id: string;
  rarityCode: "PACK" | "EPIC" | "LEGENDARY";
  chatMessage: string;
}

const RARITY_DOT: Record<string, string> = {
  LEGENDARY: "🟡",
  EPIC: "🟣",
  RARE: "🔵",
  UNCOMMON: "🟢",
  COMMON: "⚪",
};

const RARITY_RANK: Record<string, number> = {
  LEGENDARY: 5,
  EPIC: 4,
  RARE: 3,
  UNCOMMON: 2,
  COMMON: 1,
};

/**
 * Polling endpoint for twitch-bot so ALL packs opened on the web app
 * (purchase, free cooldown, vouchers, bundles) are announced live in Twitch chat,
 * matching the !pack format used when packs are opened directly in Twitch chat.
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

    const lookbackSince = new Date(Date.now() - 45_000);
    const db = getDb();

    const openingRows = await db
      .select({
        openingId: schema.packOpenings.id,
        openedAt: schema.packOpenings.openedAt,
        collectorDisplayName: schema.users.displayName,
        packName: schema.packs.name,
        packCardsCount: schema.packs.cardsCount,
      })
      .from(schema.packOpenings)
      .innerJoin(schema.users, eq(schema.packOpenings.userId, schema.users.id))
      .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
      .where(
        and(
          gt(schema.packOpenings.openedAt, lookbackSince),
          notLike(schema.packOpenings.idempotencyKey, "bot:%"),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt))
      .limit(15);

    const openingIds = openingRows.map((row) => row.openingId);
    const itemRows =
      openingIds.length > 0
        ? await db
            .select({
              packOpeningId: schema.packOpeningItems.packOpeningId,
              slotIndex: schema.packOpeningItems.slotIndex,
              wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
              cardName: schema.cards.name,
              rarityCode: schema.rarities.code,
              rarityName: schema.rarities.name,
            })
            .from(schema.packOpeningItems)
            .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
            .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
            .where(inArray(schema.packOpeningItems.packOpeningId, openingIds))
            .orderBy(asc(schema.packOpeningItems.slotIndex))
        : [];

    const itemsByOpening = new Map<string, typeof itemRows>();
    for (const item of itemRows) {
      const list = itemsByOpening.get(item.packOpeningId) ?? [];
      list.push(item);
      itemsByOpening.set(item.packOpeningId, list);
    }

    const cleanHost = publicEnv.NEXT_PUBLIC_APP_URL
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, "");

    const alerts: BotWebPullAlert[] = [];
    for (const opening of openingRows) {
      const items = itemsByOpening.get(opening.openingId) ?? [];
      // Only announce single 1-unit pack openings in Twitch chat (exclude x5/x10 bundles & bulk opens)
      if (items.length === 0 || items.length > opening.packCardsCount) continue;

      const hasLegendary = items.some((i) => i.rarityCode === "LEGENDARY");
      const hasEpic = items.some((i) => i.rarityCode === "EPIC");

      // If a bulk opening has >5 cards, highlight the 5 best rarities + count of remaining cards
      const sortedForDisplay =
        items.length > 5
          ? [...items].sort((a, b) => (RARITY_RANK[b.rarityCode] ?? 0) - (RARITY_RANK[a.rarityCode] ?? 0))
          : items;
      const shown = sortedForDisplay.slice(0, 5);
      const extraCount = items.length - shown.length;

      const cardsSummary = shown
        .map((item) => {
          const dot = RARITY_DOT[item.rarityCode] ?? "⚪";
          const isHighlight = item.rarityCode === "LEGENDARY" || item.rarityCode === "EPIC";
          return isHighlight ? `${dot} ${item.cardName} (${item.rarityName})` : `${dot} ${item.cardName}`;
        })
        .join(" · ");

      const extraTag = extraCount > 0 ? ` (+${extraCount} más)` : "";
      const newCount = items.filter((i) => i.wasNewDiscovery).length;
      const newTag =
        newCount === 0
          ? "Repetidas"
          : newCount === 1
            ? "✨ 1 nueva"
            : `✨ ${newCount} nuevas`;

      const prefix = hasLegendary ? "👑" : hasEpic ? "✨" : "🎴";
      const rawMsg = `${prefix} @${opening.collectorDisplayName} abrió ${opening.packName} (Web): ${cardsSummary}${extraTag} | ${newTag} → ${cleanHost}/album`;

      alerts.push({
        id: `web-pack:${opening.openingId}`,
        rarityCode: hasLegendary ? "LEGENDARY" : hasEpic ? "EPIC" : "PACK",
        chatMessage: rawMsg.length > 460 ? `${rawMsg.slice(0, 457)}...` : rawMsg,
      });
    }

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
