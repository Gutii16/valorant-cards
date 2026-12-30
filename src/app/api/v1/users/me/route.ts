import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db/client";
import { getServerEnv } from "@/lib/env";
import { ForbiddenError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";

const selfDeleteSchema = z.object({
  confirmation: z.string().trim(),
});

/**
 * Soft-disables the user's profile and sends it to the Admin Recycle Bin.
 * Cards, wallet and achievements remain intact until an Admin restores or permanently deletes the account.
 */
export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`self-delete:${auth.user.id}`);

    if (isAdmin(auth.user)) {
      throw new ForbiddenError("Una cuenta de administrador no puede enviarse a la papelera.");
    }

    const body = selfDeleteSchema.parse(await request.json());
    if (body.confirmation.toUpperCase() !== "ELIMINAR") {
      throw new ValidationError('Debes escribir exactamente "ELIMINAR" para confirmar.');
    }

    const db = getDb();
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({
          deletionRequestedAt: now,
          isProfilePublic: false,
          isBanned: true,
          updatedAt: now,
        })
        .where(eq(schema.users.id, auth.user.id));

      await tx.delete(schema.userSessions).where(eq(schema.userSessions.userId, auth.user.id));
    });

    const env = getServerEnv();
    const requestId = getRequestId(request);
    const response = apiOk(
      {
        archived: true,
        deletionRequestedAt: now.toISOString(),
        message:
          "Tu perfil ha sido deshabilitado y enviado a la papelera de revisión del administrador. Tus cartas se conservan hasta la decisión final del administrador.",
      },
      { requestId },
    );
    response.cookies.set(env.SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    return apiError(error, request);
  }
}
