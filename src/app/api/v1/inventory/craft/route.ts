import { randomInt } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { AppError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";

const CRAFT_RECIPES: Record<
  "COMMON" | "UNCOMMON" | "RARE" | "EPIC",
  { targetRarity: "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY"; requiredDuplicates: number }
> = {
  COMMON: { targetRarity: "UNCOMMON", requiredDuplicates: 5 },
  UNCOMMON: { targetRarity: "RARE", requiredDuplicates: 5 },
  RARE: { targetRarity: "EPIC", requiredDuplicates: 5 },
  EPIC: { targetRarity: "LEGENDARY", requiredDuplicates: 5 },
};

const craftSchema = z.object({
  sourceRarity: z.enum(["COMMON", "UNCOMMON", "RARE", "EPIC"]),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`inventory-craft:${auth.user.id}`);

    const body = craftSchema.parse(await request.json());
    const recipe = CRAFT_RECIPES[body.sourceRarity];
    const db = getDb();

    const result = await db.transaction(async (tx) => {
      // 1. Find all unlocked duplicate rows of sourceRarity (always keeping at least 1 copy!)
      const dupRows = await tx
        .select({
          cardId: schema.userInventory.cardId,
          quantity: schema.userInventory.quantity,
          lockedQuantity: schema.userInventory.lockedQuantity,
        })
        .from(schema.userInventory)
        .innerJoin(schema.cards, eq(schema.userInventory.cardId, schema.cards.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            eq(schema.userInventory.userId, auth.user.id),
            eq(schema.rarities.code, body.sourceRarity),
            gt(schema.userInventory.quantity, 1),
          ),
        );

      const availableList = dupRows
        .map((r) => ({
          cardId: r.cardId,
          quantity: r.quantity,
          freeDuplicates: Math.max(0, r.quantity - r.lockedQuantity - 1),
        }))
        .filter((r) => r.freeDuplicates > 0)
        .sort((a, b) => b.freeDuplicates - a.freeDuplicates);

      const totalFree = availableList.reduce((acc, r) => acc + r.freeDuplicates, 0);
      if (totalFree < recipe.requiredDuplicates) {
        throw new ValidationError(
          `Necesitas al menos ${recipe.requiredDuplicates} copias repetidas libres (tienes ${totalFree}).`,
        );
      }

      // 2. Pick a random active card of targetRarity
      const pool = await tx
        .select({
          id: schema.cards.id,
          code: schema.cards.code,
          name: schema.cards.name,
          frontImageUrl: schema.cards.frontImageUrl,
          categoryCode: schema.cardCategories.code,
          categoryName: schema.cardCategories.name,
          rarityCode: schema.rarities.code,
          rarityName: schema.rarities.name,
          rarityColorHex: schema.rarities.colorHex,
        })
        .from(schema.cards)
        .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
        .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
        .where(
          and(
            eq(schema.cards.isActive, true),
            isNull(schema.cards.deletedAt),
            eq(schema.rarities.code, recipe.targetRarity),
          ),
        );

      if (pool.length === 0) {
        throw new AppError("No hay cartas disponibles para forjar en esta rareza.", "INTERNAL_ERROR", 500);
      }

      const forgedCard = pool[randomInt(0, pool.length)]!;

      // 3. Deduct exactly 5 duplicate copies
      let remaining = recipe.requiredDuplicates;
      for (const row of availableList) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, row.freeDuplicates);
        const nextQty = row.quantity - take;
        remaining -= take;

        await tx
          .update(schema.userInventory)
          .set({ quantity: nextQty, updatedAt: new Date() })
          .where(
            and(
              eq(schema.userInventory.userId, auth.user.id),
              eq(schema.userInventory.cardId, row.cardId),
            ),
          );

        await tx.insert(schema.inventoryMovements).values({
          userId: auth.user.id,
          cardId: row.cardId,
          delta: -take,
          balanceAfter: nextQty,
          movementType: "CRAFT_CONSUME",
          referenceType: "CRAFT",
        });
      }

      // 4. Credit forged card (+1)
      const existingTarget = await tx
        .select({ quantity: schema.userInventory.quantity })
        .from(schema.userInventory)
        .where(
          and(
            eq(schema.userInventory.userId, auth.user.id),
            eq(schema.userInventory.cardId, forgedCard.id),
          ),
        )
        .limit(1);

      const wasNewDiscovery = !existingTarget[0] || existingTarget[0].quantity === 0;
      const newTargetQty = (existingTarget[0]?.quantity ?? 0) + 1;

      if (existingTarget[0]) {
        await tx
          .update(schema.userInventory)
          .set({
            quantity: newTargetQty,
            lastAcquiredAt: new Date(),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(schema.userInventory.userId, auth.user.id),
              eq(schema.userInventory.cardId, forgedCard.id),
            ),
          );
      } else {
        await tx.insert(schema.userInventory).values({
          userId: auth.user.id,
          cardId: forgedCard.id,
          quantity: 1,
          lockedQuantity: 0,
        });
      }

      await tx.insert(schema.inventoryMovements).values({
        userId: auth.user.id,
        cardId: forgedCard.id,
        delta: 1,
        balanceAfter: newTargetQty,
        movementType: "CRAFT_REWARD",
        referenceType: "CRAFT",
      });

      // Update user_stats counters
      await tx
        .update(schema.userStats)
        .set({
          totalCardsCount: sql`GREATEST(0, ${schema.userStats.totalCardsCount} - ${recipe.requiredDuplicates - 1})`,
          uniqueCardsCount: wasNewDiscovery
            ? sql`${schema.userStats.uniqueCardsCount} + 1`
            : schema.userStats.uniqueCardsCount,
          legendaryCardsCount:
            wasNewDiscovery && forgedCard.rarityCode === "LEGENDARY"
              ? sql`${schema.userStats.legendaryCardsCount} + 1`
              : schema.userStats.legendaryCardsCount,
          updatedAt: new Date(),
        })
        .where(eq(schema.userStats.userId, auth.user.id));

      return {
        forgedCard,
        wasNewDiscovery,
        consumedCount: recipe.requiredDuplicates,
        sourceRarity: body.sourceRarity,
      };
    });

    return apiOk(result, { status: 201, requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
