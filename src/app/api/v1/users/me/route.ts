import { type NextRequest } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { assertSameOrigin } from "@/lib/security/csrf";
import { hashIpAddress } from "@/lib/security/crypto";
import { mutationRateLimiter } from "@/lib/security/rate-limit";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { deleteUserProfileAtomically } from "@/modules/users/infrastructure/delete-user.repository";

const selfDeleteSchema = z.object({
  confirmation: z.string().trim(),
});

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const auth = await requireApiAuth();
    mutationRateLimiter.consume(`self-delete:${auth.user.id}`);

    const body = selfDeleteSchema.parse(await request.json());
    if (body.confirmation.toUpperCase() !== "ELIMINAR") {
      throw new ValidationError('Debes escribir exactamente "ELIMINAR" para confirmar.');
    }

    const env = getServerEnv();
    const requestId = getRequestId(request);
    const ipRaw = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const ipHash = hashIpAddress(ipRaw, env.SESSION_SECRET);

    const result = await deleteUserProfileAtomically({
      targetUserId: auth.user.id,
      actorUserId: auth.user.id,
      reason: "Auto-eliminación de perfil solicitada por el usuario",
      ipHash,
      requestId,
      forbidDeletingAdmin: true,
    });

    const response = apiOk(result, { requestId });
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
