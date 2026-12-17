/**
 * Live runtime QA probe against a running Next.js production server.
 * Verifies HTTP responses, security headers, server-side redirects, API 401 guards,
 * and forged Twitch EventSub rejection.
 */
import assert from "node:assert/strict";

const BASE = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3099";

async function run() {
  // 1. Health endpoint + security headers
  const health = await fetch(`${BASE}/api/v1/health`);
  assert.equal(health.status, 200, "Health endpoint should return 200");
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("x-frame-options"), "DENY");
  assert.ok(health.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  assert.ok(health.headers.get("x-request-id"), "X-Request-Id header should be present");
  const healthBody = await health.json();
  assert.equal(healthBody.data.status, "ok");

  // 2. Public pages return 200
  for (const route of ["/", "/login", "/collection", "/leaderboard", "/events"]) {
    const res = await fetch(`${BASE}${route}`);
    assert.equal(res.status, 200, `Public route ${route} should return 200`);
  }

  // 3. Protected pages redirect to /login on server (without following redirect)
  for (const route of ["/album", "/packs", "/inventory", "/trades", "/profile", "/admin"]) {
    const res = await fetch(`${BASE}${route}`, { redirect: "manual" });
    assert.ok(
      res.status >= 300 && res.status < 400,
      `Protected route ${route} should redirect, got ${res.status}`,
    );
    const location = res.headers.get("location") ?? "";
    assert.ok(
      location.includes("/login"),
      `Protected route ${route} should redirect to /login, got ${location}`,
    );
  }

  // 4. Protected & admin API endpoints return 401
  for (const api of [
    "/api/v1/auth/me",
    "/api/v1/album",
    "/api/v1/inventory",
    "/api/v1/wallet",
    "/api/v1/trades",
    "/api/v1/achievements",
    "/api/v1/admin/dashboard",
  ]) {
    const res = await fetch(`${BASE}${api}`);
    assert.equal(res.status, 401, `Protected API ${api} should return 401`);
  }

  // 5. Forged Twitch EventSub webhook rejected (403 or 503)
  const forged = await fetch(`${BASE}/api/v1/webhooks/twitch/eventsub`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "twitch-eventsub-message-id": "fake-id",
      "twitch-eventsub-message-timestamp": new Date().toISOString(),
      "twitch-eventsub-message-signature": "sha256=0000",
      "twitch-eventsub-message-type": "notification",
    },
    body: JSON.stringify({ event: { user_id: "1" } }),
  });
  assert.ok(
    forged.status === 403 || forged.status === 503,
    `Forged EventSub webhook must be rejected, got ${forged.status}`,
  );

  // 6. Unauthorized Twitch Bot API request rejected (401 or 503)
  const unauthedBot = await fetch(`${BASE}/api/v1/bot/packs/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ twitchId: "123", username: "hacker" }),
  });
  assert.ok(
    unauthedBot.status === 401 || unauthedBot.status === 503,
    `Unauthorized bot endpoint must be rejected, got ${unauthedBot.status}`,
  );

  // 7. Unknown route returns custom 404
  const notFound = await fetch(`${BASE}/non-existent-sector-404`);
  assert.equal(notFound.status, 404, "Unknown route should return 404");

  console.log("ALL LIVE RUNTIME QA SMOKE CHECKS PASSED (20 assertions).");
}

run().catch((err) => {
  console.error("LIVE RUNTIME SMOKE CHECK FAILED:", err);
  process.exit(1);
});
