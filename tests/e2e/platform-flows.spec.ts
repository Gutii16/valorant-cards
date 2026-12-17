import { expect, test } from "@playwright/test";

test.describe("VALORANT COLLECTION — Core Flows, Responsive UX & Security", () => {
  test("renders tactical landing page with GutaCrew branding and legal disclaimer", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    // Security headers check
    const headers = response?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-request-id"]).toBeTruthy();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Colecciona el Arsenal");
    await expect(page.getByText("GutaCrew", { exact: false }).first()).toBeVisible();
    await expect(
      page.getByText("No está afiliado, patrocinado ni respaldado por Riot Games", {
        exact: false,
      }),
    ).toBeVisible();
  });

  test("navigates public routes cleanly without errors", async ({ page }) => {
    for (const route of ["/login", "/collection", "/leaderboard", "/events"]) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
    }
  });

  test("enforces server-side auth redirects on private and admin routes", async ({ page }) => {
    for (const protectedRoute of [
      "/album",
      "/packs",
      "/inventory",
      "/trades",
      "/profile",
      "/admin",
    ]) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(protectedRoute)}`));
    }
  });

  test("protects private and admin API endpoints with 401 and blocks forged EventSub webhooks", async ({
    request,
  }) => {
    const health = await request.get("/api/v1/health");
    expect(health.status()).toBe(200);
    const healthJson = (await health.json()) as { data: { status: string } };
    expect(healthJson.data.status).toBe("ok");

    for (const endpoint of [
      "/api/v1/auth/me",
      "/api/v1/album",
      "/api/v1/inventory",
      "/api/v1/wallet",
      "/api/v1/trades",
      "/api/v1/achievements",
      "/api/v1/admin/dashboard",
    ]) {
      const res = await request.get(endpoint);
      expect(res.status()).toBe(401);
    }

    // Forged Twitch EventSub webhook must be rejected (403 or 503 when secret unconfigured)
    const forgedWebhook = await request.post("/api/v1/webhooks/twitch/eventsub", {
      data: { event: { user_id: "12345" } },
      headers: {
        "twitch-eventsub-message-id": "forged-id",
        "twitch-eventsub-message-timestamp": new Date().toISOString(),
        "twitch-eventsub-message-signature": "sha256=deadbeef",
        "twitch-eventsub-message-type": "notification",
      },
    });
    expect([403, 503]).toContain(forgedWebhook.status());
  });

  test("renders custom tactical 404 screen for unknown routes", async ({ page }) => {
    const res = await page.goto("/ruta-que-no-existe-404");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("404 — Sector no encontrado")).toBeVisible();
  });
});
