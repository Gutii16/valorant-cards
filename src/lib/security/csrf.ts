import { ForbiddenError } from "@/lib/http/errors";
import { publicEnv } from "@/lib/env";

/**
 * Verifies same-origin for cookie-authenticated state-changing requests (CSRF defense).
 */
export function assertSameOrigin(
  request: Request,
  allowedOrigin: string = new URL(publicEnv.NEXT_PUBLIC_APP_URL).origin,
): void {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const secFetchSite = request.headers.get("sec-fetch-site");

  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    throw new ForbiddenError("Cross-site state-changing request rejected");
  }

  if (origin) {
    if (origin !== allowedOrigin) {
      throw new ForbiddenError("Invalid request origin");
    }
    return;
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (refOrigin !== allowedOrigin) {
        throw new ForbiddenError("Invalid request referer");
      }
      return;
    } catch {
      throw new ForbiddenError("Malformed request referer");
    }
  }

  // Allow non-browser same-site test requests only if explicitly no Origin/Referer and not cross-site
  if (process.env.NODE_ENV === "production") {
    throw new ForbiddenError("Missing origin header on mutating request");
  }
}

export function extractClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() ?? null;
}
