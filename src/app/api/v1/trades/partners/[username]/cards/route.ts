import { and, eq, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { getDb, schema } from "@/lib/db/client";
import { NotFoundError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";

/**
 * Returns the real available cards owned by a chosen trade partner so the user
 * can visually browse and pick only cards that partner actually owns.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string }> },
) {
  try {
    await requireApiAuth();
    const { username: rawUsername } = await context.params;
    const normalized = decodeURIComponent(rawUsername).trim().toLowerCase().replace(/^@/, "");
    if (!normalized) {
      throw new NotFoundError("Usuario no encontrado.");
    }

    const db = getDb();
    const userRows = await db
      .select({
        id: schema.users.id,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
      })
      .from(schema.users)
      .where(
        and(
          sql`LOWER(${schema.users.username}) = ${normalized}`,
          eq(schema.users.isBanned, false),
        ),
      )
      .limit(1);

    const partner = userRows[0];
    if (!partner) {
      throw new NotFoundError("Usuario no encontrado o no disponible.");
    }

    const allOwned = await inventoryRepository.listOwnedCardsForUser(partner.id);
    const availableCards = allOwned.filter((entry) => entry.availableQuantity > 0);

    return apiOk(
      {
        partner,
        cards: availableCards,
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
