import { and, asc, eq, gt, inArray, like } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { UnauthorizedError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { timingSafeEqualStrings } from "@/lib/security/crypto";

export interface ObsOverlayPullEvent {
  kind: "card_pull";
  id: string;
  openedAt: string;
  collectorDisplayName: string;
  collectorUsername: string;
  packName: string;
  source: string;
  wasNewDiscovery: boolean;
  card: {
    code: string;
    name: string;
    categoryCode: string;
    categoryName: string;
    rarityCode: "EPIC" | "LEGENDARY";
    rarityName: string;
    rarityColorHex: string;
    frontImageUrl: string;
  };
}

export interface ObsOverlayTwitchPackCard {
  id: string;
  code: string;
  name: string;
  categoryCode: string;
  categoryName: string;
  rarityCode: string;
  rarityName: string;
  rarityColorHex: string;
  frontImageUrl: string;
  wasNewDiscovery: boolean;
}

export interface ObsOverlayTwitchPackEvent {
  kind: "twitch_pack_open";
  id: string;
  openedAt: string;
  collectorDisplayName: string;
  collectorUsername: string;
  packName: string;
  cards: ObsOverlayTwitchPackCard[];
}

export interface ObsOverlayRewardEvent {
  kind: "twitch_reward";
  id: string;
  createdAt: string;
  collectorDisplayName: string;
  collectorUsername: string;
  source: "TWITCH_SUB" | "TWITCH_BITS";
  packsCount: number;
  label: string;
  isElite: boolean;
}

export type ObsOverlayEvent =
  | ObsOverlayPullEvent
  | ObsOverlayTwitchPackEvent
  | ObsOverlayRewardEvent;

export async function getConfiguredOverlayToken(): Promise<string> {
  const db = getDb();
  const rows = await db
    .select({ value: schema.systemSettings.value })
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.key, "obs_overlay_token"))
    .limit(1);

  const val = rows[0]?.value;
  return typeof val === "string" ? val.trim() : "";
}

/**
 * Lightweight polling endpoint for the OBS Browser Source (/overlay?token=...).
 * Uses a generous 45-second server-clock lookback window (deduplicated client-side by event ID)
 * so pack-opening transactions that take 5–10s to commit are NEVER missed by clock skew.
 * Returns:
 *  - All Twitch chat !pack openings (5-card banner on OBS)
 *  - All EPIC & LEGENDARY card pulls (from both Web and Twitch !pack)
 *  - Twitch Sub / 5-Subs / 500-Bits reward alerts
 */
export async function GET(request: NextRequest) {
  try {
    const providedToken = request.nextUrl.searchParams.get("token")?.trim() ?? "";
    const configuredToken = await getConfiguredOverlayToken();

    if (
      !configuredToken ||
      !providedToken ||
      !timingSafeEqualStrings(providedToken, configuredToken)
    ) {
      throw new UnauthorizedError("Token de overlay OBS inválido.");
    }

    // Always look back 45s on server clock; ObsOverlayClient deduplicates by event ID
    const lookbackSince = new Date(Date.now() - 45_000);

    const db = getDb();
    const [pullRows, twitchPackRows, voucherRows] = await Promise.all([
      db
        .select({
          itemId: schema.packOpeningItems.id,
          openedAt: schema.packOpenings.openedAt,
          source: schema.packOpenings.source,
          wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
          collectorDisplayName: schema.users.displayName,
          collectorUsername: schema.users.username,
          packName: schema.packs.name,
          cardCode: schema.cards.code,
          cardName: schema.cards.name,
          frontImageUrl: schema.cards.frontImageUrl,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityColorHex: schema.rarities.colorHex,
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
            inArray(schema.rarities.code, ["EPIC", "LEGENDARY"]),
          ),
        )
        .orderBy(asc(schema.packOpenings.openedAt))
        .limit(15),
      db
        .select({
          openingId: schema.packOpenings.id,
          itemId: schema.packOpeningItems.id,
          slotIndex: schema.packOpeningItems.slotIndex,
          openedAt: schema.packOpenings.openedAt,
          wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
          collectorDisplayName: schema.users.displayName,
          collectorUsername: schema.users.username,
          packName: schema.packs.name,
          cardCode: schema.cards.code,
          cardName: schema.cards.name,
          frontImageUrl: schema.cards.frontImageUrl,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityColorHex: schema.rarities.colorHex,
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
            like(schema.packOpenings.idempotencyKey, "bot:%"),
          ),
        )
        .orderBy(asc(schema.packOpenings.openedAt), asc(schema.packOpeningItems.slotIndex))
        .limit(60),
      db
        .select({
          id: schema.userPackVouchers.id,
          createdAt: schema.userPackVouchers.createdAt,
          source: schema.userPackVouchers.source,
          label: schema.userPackVouchers.label,
          idempotencyKey: schema.userPackVouchers.idempotencyKey,
          allowedPackCodes: schema.userPackVouchers.allowedPackCodes,
          collectorDisplayName: schema.users.displayName,
          collectorUsername: schema.users.username,
        })
        .from(schema.userPackVouchers)
        .innerJoin(schema.users, eq(schema.userPackVouchers.userId, schema.users.id))
        .where(
          and(
            gt(schema.userPackVouchers.createdAt, lookbackSince),
            inArray(schema.userPackVouchers.source, ["TWITCH_SUB", "TWITCH_BITS"]),
          ),
        )
        .orderBy(asc(schema.userPackVouchers.createdAt))
        .limit(40),
    ]);

    const pullEvents: ObsOverlayPullEvent[] = pullRows.map((r) => ({
      kind: "card_pull",
      id: `pull:${r.itemId}`,
      openedAt: r.openedAt.toISOString(),
      collectorDisplayName: r.collectorDisplayName,
      collectorUsername: r.collectorUsername,
      packName: r.packName,
      source: r.source,
      wasNewDiscovery: r.wasNewDiscovery,
      card: {
        code: r.cardCode,
        name: r.cardName,
        categoryCode: r.categoryCode,
        categoryName: r.categoryName,
        rarityCode: r.rarityCode === "LEGENDARY" ? "LEGENDARY" : "EPIC",
        rarityName: r.rarityName,
        rarityColorHex: r.rarityColorHex,
        frontImageUrl: r.frontImageUrl,
      },
    }));

    // Group all cards from each Twitch !pack opening into 1 clean multi-card OBS overlay banner
    const twitchPackMap = new Map<string, ObsOverlayTwitchPackEvent>();
    for (const r of twitchPackRows) {
      const cardEntry: ObsOverlayTwitchPackCard = {
        id: r.itemId,
        code: r.cardCode,
        name: r.cardName,
        categoryCode: r.categoryCode,
        categoryName: r.categoryName,
        rarityCode: r.rarityCode,
        rarityName: r.rarityName,
        rarityColorHex: r.rarityColorHex,
        frontImageUrl: r.frontImageUrl,
        wasNewDiscovery: r.wasNewDiscovery,
      };
      const existing = twitchPackMap.get(r.openingId);
      if (existing) {
        existing.cards.push(cardEntry);
      } else {
        twitchPackMap.set(r.openingId, {
          kind: "twitch_pack_open",
          id: `twitch-pack:${r.openingId}`,
          openedAt: r.openedAt.toISOString(),
          collectorDisplayName: r.collectorDisplayName,
          collectorUsername: r.collectorUsername,
          packName: r.packName,
          cards: [cardEntry],
        });
      }
    }

    // Group vouchers belonging to the same Twitch event (e.g. ":1", ":2" suffix) into 1 OBS alert
    const rewardGroups = new Map<string, ObsOverlayRewardEvent>();
    for (const v of voucherRows) {
      const baseKey = v.idempotencyKey.replace(/:\d+$/, "");
      const existing = rewardGroups.get(baseKey);
      if (existing) {
        existing.packsCount += 1;
      } else {
        const isElite =
          v.allowedPackCodes.includes("RADIANT_PACK") ||
          v.allowedPackCodes.includes("LEGENDARY_PACK");
        rewardGroups.set(baseKey, {
          kind: "twitch_reward",
          id: `reward:${baseKey}`,
          createdAt: v.createdAt.toISOString(),
          collectorDisplayName: v.collectorDisplayName,
          collectorUsername: v.collectorUsername,
          source: v.source === "TWITCH_BITS" ? "TWITCH_BITS" : "TWITCH_SUB",
          packsCount: 1,
          label: v.label,
          isElite,
        });
      }
    }

    const events: ObsOverlayEvent[] = [
      ...rewardGroups.values(),
      ...twitchPackMap.values(),
      ...pullEvents,
    ];

    return apiOk(
      {
        serverTime: new Date().toISOString(),
        events,
      },
      {
        requestId: getRequestId(request),
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
