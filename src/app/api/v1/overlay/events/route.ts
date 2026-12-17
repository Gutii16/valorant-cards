import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { UnauthorizedError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { timingSafeEqualStrings } from "@/lib/security/crypto";

export interface ObsOverlayPullEvent {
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
 * Returns newly opened EPIC & LEGENDARY pulls after `since` timestamp.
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

    const sinceRaw = request.nextUrl.searchParams.get("since");
    const parsedSince = sinceRaw ? new Date(sinceRaw) : new Date(Date.now() - 10_000);
    const safeSince = Number.isNaN(parsedSince.getTime())
      ? new Date(Date.now() - 10_000)
      : parsedSince;

    const db = getDb();
    const rows = await db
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
      .innerJoin(schema.packOpenings, eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id))
      .innerJoin(schema.users, eq(schema.packOpenings.userId, schema.users.id))
      .innerJoin(schema.packs, eq(schema.packOpenings.packId, schema.packs.id))
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.rarities, eq(schema.packOpeningItems.rarityId, schema.rarities.id))
      .where(
        and(
          gt(schema.packOpenings.openedAt, safeSince),
          inArray(schema.rarities.code, ["EPIC", "LEGENDARY"]),
        ),
      )
      .orderBy(asc(schema.packOpenings.openedAt))
      .limit(10);

    const events: ObsOverlayPullEvent[] = rows.map((r) => ({
      id: r.itemId,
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

    return apiOk(
      {
        serverTime: new Date().toISOString(),
        events,
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
