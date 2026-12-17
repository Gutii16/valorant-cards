import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const sessions = await authRepository.listActiveSessionsForUser(auth.user.id, auth.sessionId);

    return apiOk(
      {
        sessions: sessions.map((s) => ({
          id: s.id,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.isCurrent,
        })),
      },
      { requestId: getRequestId(request) },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
