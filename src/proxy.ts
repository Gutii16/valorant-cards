import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PAGE_PREFIXES = [
  "/album",
  "/packs",
  "/inventory",
  "/trades",
  "/profile",
  "/admin",
] as const;

const STATIC_ASSET_EXT = /\.(?:svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|css|js|map)$/i;

function isProtectedPagePath(pathname: string): boolean {
  // Never auth-gate static public assets (e.g. /packs/basic-pack.jpg, /packs/radiant-pack.svg)
  if (STATIC_ASSET_EXT.test(pathname)) {
    return false;
  }
  // `/profile/[username]` is public (privacy controlled inside page); `/profile` exact is private dashboard
  if (pathname === "/profile") {
    return true;
  }
  return PROTECTED_PAGE_PREFIXES.some(
    (prefix) => prefix !== "/profile" && (pathname === prefix || pathname.startsWith(`${prefix}/`)),
  );
}

export function proxy(request: NextRequest): NextResponse {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const { pathname, search } = request.nextUrl;

  // Canonical 308 redirect from old valorantcards.com domains to cards.gutacrew.com (except /api/*)
  const rawHost = (request.headers.get("host") ?? "").toLowerCase().split(":")[0];
  if (
    (rawHost === "valorantcards.com" ||
      rawHost === "www.valorantcards.com" ||
      rawHost === "gutacrew.valorantcards.com") &&
    !pathname.startsWith("/api/")
  ) {
    const targetUrl = new URL(`https://cards.gutacrew.com${pathname}${search}`);
    const redirectResponse = NextResponse.redirect(targetUrl, 308);
    redirectResponse.headers.set("X-Request-Id", requestId);
    return redirectResponse;
  }

  // Fast server-side HTTP 307 redirect for protected pages when no session cookie is present.
  // Full session hash + RBAC validation still executes inside each Server Component / API guard.
  const sessionCookieName = process.env.SESSION_COOKIE_NAME || "vc_session";
  if (isProtectedPagePath(pathname) && !request.cookies.get(sessionCookieName)?.value) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
    const redirectResponse = NextResponse.redirect(loginUrl, 307);
    redirectResponse.headers.set("X-Request-Id", requestId);
    return redirectResponse;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const scriptSrc =
    process.env.NODE_ENV === "production"
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

  response.headers.set("X-Request-Id", requestId);
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://static-cdn.jtvnw.net https://*.supabase.co https://media.valorant-api.com",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  );

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
