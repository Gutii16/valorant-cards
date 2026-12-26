import { and, eq, gt, inArray } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";

const showcaseSchema = z.object({
  cardIds: z.array(z.string().uuid()).max(3),
});

export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`profile-showcase:${auth.user.id}`);

    const body = showcaseSchema.parse(await request.json());
    const uniqueCardIds = Array.from(new Set(body.cardIds)).slice(0, 3);
    const db = getDb();

    if (uniqueCardIds.length > 0) {
      const ownedRows = await db
        .select({ cardId: schema.userInventory.cardId })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, auth.user.id),
            inArray(schema.userInventory.cardId, uniqueCardIds),
            gt(schema.userInventory.quantity, 0),
          ),
        );
      if (ownedRows.length !== uniqueCardIds.length) {
        throw new ValidationError("Solo puedes destacar en tu vitrina cartas que ya posees.");
      }
    }

    await db
      .update(schema.users)
      .set({ showcaseCardIds: uniqueCardIds, updatedAt: new Date() })
      .where(eq(schema.users.id, auth.user.id));

    return apiOk({ showcaseCardIds: uniqueCardIds }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
