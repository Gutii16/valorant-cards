import { and, asc, eq, gt, inArray } from "drizzle-orm";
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

export interface ObsOverlayPackCard {
  itemId: string;
  slotIndex: number;
  wasNewDiscovery: boolean;
  code: string;
  name: string;
  categoryCode: string;
  categoryName: string;
  rarityCode: string;
  rarityName: string;
  rarityColorHex: string;
  frontImageUrl: string;
}

export interface ObsOverlayPackEvent {
  kind: "pack_opening";
  id: string;
  openedAt: string;
  collectorDisplayName: string;
  collectorUsername: string;
  collectorAvatarUrl: string | null;
  packCode: string;
  packName: string;
  packImageUrl: string | null;
  source: string;
  cards: ObsOverlayPackCard[];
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
  | ObsOverlayPackEvent
  | ObsOverlayRewardEvent;

export type OverlayChannel = "all" | "packs" | "pulls";

export interface ObsOverlaysConfig {
  enabled: boolean;
  packsEnabled: boolean;
  pullsEnabled: boolean;
  goalEnabled: boolean;
  goalTarget: number;
  goalReward: string;
  goalResetAt: string | null;
}

export const DEFAULT_GOAL_REWARD = "2 PACKS IMMORTAL + 1 RADIANTE";

export const DEFAULT_OBS_OVERLAYS_CONFIG: ObsOverlaysConfig = {
  enabled: true,
  packsEnabled: true,
  pullsEnabled: true,
  goalEnabled: true,
  goalTarget: 50,
  goalReward: DEFAULT_GOAL_REWARD,
  goalResetAt: null,
};

export function parseObsOverlaysConfig(raw: unknown): ObsOverlaysConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_OBS_OVERLAYS_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const rawTarget = typeof obj.goalTarget === "number" ? obj.goalTarget : Number(obj.goalTarget);
  const goalTarget = Number.isFinite(rawTarget)
    ? Math.max(5, Math.min(1000, Math.round(rawTarget)))
    : DEFAULT_OBS_OVERLAYS_CONFIG.goalTarget;
  const goalReward =
    typeof obj.goalReward === "string" && obj.goalReward.trim().length > 0
      ? obj.goalReward.trim().slice(0, 120)
      : DEFAULT_GOAL_REWARD;
  const goalResetAt =
    typeof obj.goalResetAt === "string" && !Number.isNaN(Date.parse(obj.goalResetAt))
      ? obj.goalResetAt
      : null;

  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : true,
    packsEnabled: typeof obj.packsEnabled === "boolean" ? obj.packsEnabled : true,
    pullsEnabled: typeof obj.pullsEnabled === "boolean" ? obj.pullsEnabled : true,
    goalEnabled: typeof obj.goalEnabled === "boolean" ? obj.goalEnabled : true,
    goalTarget,
    goalReward,
    goalResetAt,
  };
}

export function isOverlayChannelEnabled(
  config: ObsOverlaysConfig,
  channel: OverlayChannel,
): boolean {
  if (!config.enabled) return false;
  if (channel === "packs") return config.packsEnabled;
  if (channel === "pulls") return config.pullsEnabled;
  return config.pullsEnabled;
}

export function parseOverlayChannel(raw: string | null): OverlayChannel {
  if (raw === "packs") return "packs";
  if (raw === "pulls") return "pulls";
  return "all";
}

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

export async function getOverlaySettings(): Promise<{ token: string; config: ObsOverlaysConfig }> {
  const db = getDb();
  const rows = await db
    .select({
      key: schema.systemSettings.key,
      value: schema.systemSettings.value,
    })
    .from(schema.systemSettings)
    .where(inArray(schema.systemSettings.key, ["obs_overlay_token", "obs_overlays_config"]));

  let token = "";
  let rawConfig: unknown = null;
  for (const row of rows) {
    if (row.key === "obs_overlay_token" && typeof row.value === "string") {
      token = row.value.trim();
    } else if (row.key === "obs_overlays_config") {
      rawConfig = row.value;
    }
  }

  return {
    token,
    config: parseObsOverlaysConfig(rawConfig),
  };
}

/**
 * Lightweight polling endpoint for OBS Browser Sources:
 *  - `/overlay/packs?token=...`  -> `?channel=packs` (full pack openings with all cards)
 *  - `/overlay/pulls?token=...`  -> `?channel=pulls` (EPIC & LEGENDARY card pulls only)
 *  - `/overlay?token=...`        -> `?channel=all`   (EPIC & LEGENDARY pulls + Twitch Sub/Bits rewards)
 *
 * Uses a generous 45-second server-clock lookback window (deduplicated client-side by event ID)
 * so pack-opening transactions that take 5–10s to commit are never missed by clock skew.
 */
async function getActiveTestOverlayEvent(
  channel: OverlayChannel,
  lookbackSince: Date,
): Promise<ObsOverlayEvent | null> {
  try {
    const db = getDb();
    const rows = await db
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, "obs_overlay_test_event"))
      .limit(1);

    const raw = rows[0]?.value;
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as { createdAt?: string; event?: ObsOverlayEvent };
    if (!obj.createdAt || !obj.event) return null;

    const ts = Date.parse(obj.createdAt);
    if (Number.isNaN(ts)) return null;
    if (ts <= lookbackSince.getTime() || Date.now() - ts > 60_000) return null;

    if (channel === "packs" && obj.event.kind === "pack_opening") {
      return obj.event;
    }
    if (channel === "pulls" && obj.event.kind === "card_pull") {
      return obj.event;
    }
    if (channel === "all" && (obj.event.kind === "card_pull" || obj.event.kind === "twitch_reward")) {
      return obj.event;
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const providedToken = request.nextUrl.searchParams.get("token")?.trim() ?? "";
    const { token: configuredToken, config: overlaysConfig } = await getOverlaySettings();

    if (
      !configuredToken ||
      !providedToken ||
      !timingSafeEqualStrings(providedToken, configuredToken)
    ) {
      throw new UnauthorizedError("Token de overlay OBS inválido.");
    }

    const channel = parseOverlayChannel(request.nextUrl.searchParams.get("channel"));

    if (!isOverlayChannelEnabled(overlaysConfig, channel)) {
      return apiOk(
        {
          serverTime: new Date().toISOString(),
          enabled: false,
          events: [],
        },
        {
          requestId: getRequestId(request),
          headers: { "Cache-Control": "no-store, max-age=0" },
        },
      );
    }

    const lookbackSince = new Date(Date.now() - 45_000);
    const db = getDb();

    if (channel === "packs") {
      const openingRows = await db
        .select({
          openingId: schema.packOpenings.id,
          openedAt: schema.packOpenings.openedAt,
          source: schema.packOpenings.source,
          collectorDisplayName: schema.users.displayName,
          collectorUsername: schema.users.username,
          collectorAvatarUrl: schema.users.avatarUrl,
          packCode: schema.packs.code,
          packName: schema.packs.name,
          packImageUrl: schema.packs.imageUrl,
          packCardsCount: schema.packs.cardsCount,
        })
        .from(schema.packOpenings)
        .innerJoin(schema.users, eq(schema.packOpenings.userId, schema.users.id))
        .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
        .where(gt(schema.packOpenings.openedAt, lookbackSince))
        .orderBy(asc(schema.packOpenings.openedAt))
        .limit(12);

      const openingIds = openingRows.map((row) => row.openingId);
      const itemRows =
        openingIds.length > 0
          ? await db
              .select({
                itemId: schema.packOpeningItems.id,
                packOpeningId: schema.packOpeningItems.packOpeningId,
                slotIndex: schema.packOpeningItems.slotIndex,
                wasNewDiscovery: schema.packOpeningItems.wasNewDiscovery,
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
              .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
              .innerJoin(
                schema.cardCategories,
                eq(schema.cards.categoryId, schema.cardCategories.id),
              )
              .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
              .where(inArray(schema.packOpeningItems.packOpeningId, openingIds))
              .orderBy(asc(schema.packOpeningItems.slotIndex))
          : [];

      const itemsByOpening = new Map<string, ObsOverlayPackCard[]>();
      for (const item of itemRows) {
        const list = itemsByOpening.get(item.packOpeningId) ?? [];
        list.push({
          itemId: item.itemId,
          slotIndex: item.slotIndex,
          wasNewDiscovery: item.wasNewDiscovery,
          code: item.cardCode,
          name: item.cardName,
          categoryCode: item.categoryCode,
          categoryName: item.categoryName,
          rarityCode: item.rarityCode,
          rarityName: item.rarityName,
          rarityColorHex: item.rarityColorHex,
          frontImageUrl: item.frontImageUrl,
        });
        itemsByOpening.set(item.packOpeningId, list);
      }

      const packEvents: ObsOverlayPackEvent[] = [];
      for (const row of openingRows) {
        const cards = itemsByOpening.get(row.openingId) ?? [];
        // Only show single 1-unit pack openings on screen (exclude x5/x10 bundles & bulk voucher opens)
        if (cards.length === 0 || cards.length > row.packCardsCount) continue;
        packEvents.push({
          kind: "pack_opening",
          id: `pack:${row.openingId}`,
          openedAt: row.openedAt.toISOString(),
          collectorDisplayName: row.collectorDisplayName,
          collectorUsername: row.collectorUsername,
          collectorAvatarUrl: row.collectorAvatarUrl,
          packCode: row.packCode,
          packName: row.packName,
          packImageUrl: row.packImageUrl,
          source: row.source,
          cards,
        });
      }

      const testEvent = await getActiveTestOverlayEvent("packs", lookbackSince);
      if (testEvent && testEvent.kind === "pack_opening") {
        packEvents.push(testEvent);
      }

      return apiOk(
        {
          serverTime: new Date().toISOString(),
          enabled: true,
          events: packEvents,
        },
        {
          requestId: getRequestId(request),
          headers: { "Cache-Control": "no-store, max-age=0" },
        },
      );
    }

    const pullRowsPromise = db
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
          inArray(schema.rarities.code, ["LEGENDARY"]),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt), asc(schema.packOpeningItems.slotIndex))
      .limit(20);

    const voucherRowsPromise =
      channel === "all"
        ? db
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
            .limit(40)
        : Promise.resolve([]);

    const [pullRows, voucherRows] = await Promise.all([pullRowsPromise, voucherRowsPromise]);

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
        rarityCode: r.rarityCode === "EPIC" ? "EPIC" : "LEGENDARY",
        rarityName: r.rarityName,
        rarityColorHex: r.rarityColorHex,
        frontImageUrl: r.frontImageUrl,
      },
    }));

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

    const testEvent = await getActiveTestOverlayEvent(channel, lookbackSince);
    const events: ObsOverlayEvent[] = [
      ...rewardGroups.values(),
      ...pullEvents,
      ...(testEvent ? [testEvent] : []),
    ];

    return apiOk(
      {
        serverTime: new Date().toISOString(),
        enabled: true,
        packsEnabled: overlaysConfig.packsEnabled,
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
