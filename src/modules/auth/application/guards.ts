import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerEnv } from "@/lib/env";
import { ForbiddenError, UnauthorizedError } from "@/lib/http/errors";
import { sha256Hex } from "@/lib/security/crypto";
import { isAdmin, type AuthContext } from "@/modules/auth/domain/types";
import { authRepository, type AuthRepository } from "@/modules/auth/infrastructure/auth.repository";

export async function resolveAuthFromToken(
  rawToken: string | undefined,
  repo: AuthRepository = authRepository,
): Promise<AuthContext | null> {
  if (!rawToken || rawToken.trim().length < 16) {
    return null;
  }

  const tokenHash = sha256Hex(rawToken);
  const context = await repo.findActiveSessionByTokenHash(tokenHash);
  if (!context) {
    return null;
  }

  // Fire-and-forget throttled activity stamp
  repo.touchSessionLastSeen(context.sessionId).catch(() => undefined);
  return context;
}

/**
 * Request-scoped memoized auth resolution using React.cache().
 * Prevents duplicate DB round-trips when SiteHeader and Page Server Components
 * both read session state during the same request.
 */
export const getCurrentAuthContext = cache(async (): Promise<AuthContext | null> => {
  try {
    const cookieStore = await cookies();
    const cookieName = process.env.SESSION_COOKIE_NAME || "vc_session";
    const rawToken = cookieStore.get(cookieName)?.value;
    if (!rawToken) {
      return null;
    }

    // Validate env lazily only when a session cookie actually exists
    getServerEnv();
    return await resolveAuthFromToken(rawToken);
  } catch {
    return null;
  }
});

export function assertAuthorizedContext(context: AuthContext | null): AuthContext {
  if (!context) {
    throw new UnauthorizedError("Debes iniciar sesión con Twitch para continuar.");
  }
  if (context.user.isBanned) {
    throw new ForbiddenError("Tu cuenta está suspendida.");
  }
  return context;
}

export function assertAdminContext(context: AuthContext | null): AuthContext {
  const authed = assertAuthorizedContext(context);
  if (!isAdmin(authed.user)) {
    throw new ForbiddenError("Se requieren permisos de administrador.");
  }
  return authed;
}

export async function requireApiAuth(): Promise<AuthContext> {
  const context = await getCurrentAuthContext();
  return assertAuthorizedContext(context);
}

export async function requireApiAdmin(): Promise<AuthContext> {
  const context = await getCurrentAuthContext();
  return assertAdminContext(context);
}

export async function requirePageAuth(nextPath: string): Promise<AuthContext> {
  const context = await getCurrentAuthContext();
  if (!context) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (context.user.isBanned) {
    redirect("/login?error=account_banned");
  }
  return context;
}

export async function requireAdminPage(): Promise<AuthContext> {
  const context = await requirePageAuth("/admin");
  if (!isAdmin(context.user)) {
    redirect("/album?error=forbidden_admin");
  }
  return context;
}
