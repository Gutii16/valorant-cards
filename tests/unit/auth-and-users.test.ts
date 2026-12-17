import { describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotFoundError, RateLimitError, UnauthorizedError } from "@/lib/http/errors";
import { sha256Hex } from "@/lib/security/crypto";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  generatePkcePair,
  sanitizeRelativeRedirect,
  signOAuthTransaction,
  verifyOAuthTransaction,
} from "@/lib/security/oauth";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import {
  authenticateTwitchUser,
  buildSessionCookieOptions,
} from "@/modules/auth/application/auth.service";
import { assertAdminContext, assertAuthorizedContext } from "@/modules/auth/application/guards";
import type { AuthContext, TwitchUserProfile } from "@/modules/auth/domain/types";
import type { AuthRepository } from "@/modules/auth/infrastructure/auth.repository";
import { buildTwitchAuthorizeUrl } from "@/modules/auth/infrastructure/twitch-oauth.client";
import {
  getVisibleProfileByUsername,
  updateOwnPreferences,
} from "@/modules/users/application/profile.service";
import type { StoredUserProfile } from "@/modules/users/domain/profile";
import type { UsersRepository } from "@/modules/users/infrastructure/users.repository";

function makeAuthContext(overrides?: Partial<AuthContext["user"]>): AuthContext {
  return {
    sessionId: "00000000-0000-4000-8000-000000000001",
    sessionExpiresAt: new Date(Date.now() + 60_000),
    walletBalance: 500,
    stats: {
      uniqueCardsCount: 12,
      totalCardsCount: 18,
      legendaryCardsCount: 1,
      completedCollectionsCount: 0,
      packsOpenedCount: 4,
      albumCompletionBps: 1250,
    },
    user: {
      id: "user-1",
      twitchId: "999001",
      username: "gutafan",
      displayName: "GutaFan",
      avatarUrl: null,
      bio: "",
      favoriteAgent: "",
      favoriteRole: "",
      collectorTitle: "",
      isProfilePublic: true,
      level: 2,
      xp: 120,
      isBanned: false,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      roles: ["USER"],
      ...overrides,
    },
  };
}

describe("OAuth PKCE, state signing & open-redirect protection", () => {
  const secret = "super-secret-signing-key-with-at-least-32-chars";

  it("generates valid PKCE S256 pair and builds Twitch authorize URL without email scope", () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    expect(codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(codeChallenge).not.toBe(codeVerifier);

    const url = new URL(
      buildTwitchAuthorizeUrl({
        clientId: "cid-123",
        redirectUri: "http://localhost:3000/api/v1/auth/twitch/callback",
        state: "state-abc",
        codeChallenge,
      }),
    );

    expect(url.origin).toBe("https://id.twitch.tv");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBeNull();
  });

  it("signs and verifies OAuth transactions and rejects tampered or expired tokens", () => {
    const now = 1_700_000_000_000;
    const token = signOAuthTransaction(
      {
        state: "state-xyz",
        codeVerifier: "verifier-xyz",
        nextPath: "/album",
        exp: now + 60_000,
      },
      secret,
    );

    const verified = verifyOAuthTransaction(token, secret, now + 10_000);
    expect(verified).not.toBeNull();
    expect(verified?.state).toBe("state-xyz");

    // Tampered token
    expect(verifyOAuthTransaction(`${token}tamper`, secret, now + 10_000)).toBeNull();
    // Expired token
    expect(verifyOAuthTransaction(token, secret, now + 61_000)).toBeNull();
  });

  it("prevents open redirects", () => {
    expect(sanitizeRelativeRedirect("/album?collection=s01")).toBe("/album?collection=s01");
    expect(sanitizeRelativeRedirect("https://evil.com/phish")).toBe("/album");
    expect(sanitizeRelativeRedirect("//evil.com/phish")).toBe("/album");
    expect(sanitizeRelativeRedirect("/\\evil.com")).toBe("/album");
    expect(sanitizeRelativeRedirect("javascript:alert(1)")).toBe("/album");
  });
});

describe("CSRF origin check & rate limiting", () => {
  it("allows matching origin and rejects cross-site origins", () => {
    const okReq = new Request("http://localhost:3000/api/v1/auth/logout", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" },
    });
    expect(() => assertSameOrigin(okReq, "http://localhost:3000")).not.toThrow();

    const badOriginReq = new Request("http://localhost:3000/api/v1/auth/logout", {
      method: "POST",
      headers: { origin: "https://attacker.example" },
    });
    expect(() => assertSameOrigin(badOriginReq, "http://localhost:3000")).toThrow(ForbiddenError);

    const crossSiteReq = new Request("http://localhost:3000/api/v1/auth/logout", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "sec-fetch-site": "cross-site" },
    });
    expect(() => assertSameOrigin(crossSiteReq, "http://localhost:3000")).toThrow(ForbiddenError);
  });

  it("enforces sliding-window rate limits", () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    limiter.consume("ip:1", 100);
    limiter.consume("ip:1", 200);
    expect(() => limiter.consume("ip:1", 300)).toThrow(RateLimitError);
    // Window reset
    expect(() => limiter.consume("ip:1", 1200)).not.toThrow();
  });
});

describe("authenticateTwitchUser use case & session cookie hardening", () => {
  function createMockAuthRepo(overrides?: Partial<AuthRepository>): AuthRepository {
    return {
      getWelcomeBonusGutocoins: vi.fn().mockResolvedValue(500),
      upsertUserByTwitchId: vi.fn().mockResolvedValue({
        userId: "u-uuid-1",
        isNewUser: true,
        isBanned: false,
      }),
      createSession: vi.fn().mockResolvedValue({ id: "sess-uuid-1" }),
      findActiveSessionByTokenHash: vi.fn().mockResolvedValue(null),
      touchSessionLastSeen: vi.fn().mockResolvedValue(undefined),
      revokeSessionByTokenHash: vi.fn().mockResolvedValue(undefined),
      revokeSessionById: vi.fn().mockResolvedValue(true),
      revokeAllSessionsForUser: vi.fn().mockResolvedValue(1),
      listActiveSessionsForUser: vi.fn().mockResolvedValue([]),
      ...overrides,
    };
  }

  it("hashes opaque session token before persistence and grants admin role by Twitch ID", async () => {
    const repo = createMockAuthRepo();
    const profile: TwitchUserProfile = {
      twitchId: "77777",
      username: "gutaleader",
      displayName: "GutaLeader",
      avatarUrl: "https://static-cdn.jtvnw.net/avatar.png",
    };

    const result = await authenticateTwitchUser(
      {
        profile,
        ipAddress: "127.0.0.1",
        userAgent: "VitestAgent",
        sessionSecret: "x".repeat(48),
        sessionTtlDays: 14,
        initialAdminTwitchIdsCsv: "12345, 77777",
      },
      repo,
    );

    expect(repo.upsertUserByTwitchId).toHaveBeenCalledWith(profile, {
      grantAdminRole: true,
      welcomeBonusGutocoins: 500,
    });
    expect(repo.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u-uuid-1",
        tokenHash: sha256Hex(result.rawSessionToken),
      }),
    );
    expect(result.rawSessionToken).not.toBe(sha256Hex(result.rawSessionToken));
  });

  it("rejects banned users and never creates a session", async () => {
    const repo = createMockAuthRepo({
      upsertUserByTwitchId: vi.fn().mockResolvedValue({
        userId: "u-banned",
        isNewUser: false,
        isBanned: true,
      }),
    });

    await expect(
      authenticateTwitchUser(
        {
          profile: { twitchId: "888", username: "bad", displayName: "Bad", avatarUrl: null },
          ipAddress: null,
          userAgent: null,
          sessionSecret: "x".repeat(48),
          sessionTtlDays: 14,
          initialAdminTwitchIdsCsv: "",
        },
        repo,
      ),
    ).rejects.toThrow(ForbiddenError);

    expect(repo.createSession).not.toHaveBeenCalled();
  });

  it("sets HttpOnly, SameSite=Lax and Secure in production", () => {
    const prodOpts = buildSessionCookieOptions({ maxAgeSeconds: 3600, isProduction: true });
    expect(prodOpts).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    });
  });
});

describe("Server-side RBAC guards & Anti-IDOR profiles", () => {
  it("enforces authentication, ban check and ADMIN role", () => {
    expect(() => assertAuthorizedContext(null)).toThrow(UnauthorizedError);
    expect(() => assertAuthorizedContext(makeAuthContext({ isBanned: true }))).toThrow(
      ForbiddenError,
    );
    expect(() => assertAdminContext(makeAuthContext({ roles: ["USER"] }))).toThrow(ForbiddenError);
    expect(assertAdminContext(makeAuthContext({ roles: ["USER", "ADMIN"] })).user.id).toBe(
      "user-1",
    );
  });

  it("enforces private profile protection against IDOR while allowing owner and ADMIN", async () => {
    const privateStored: StoredUserProfile = {
      id: "owner-1",
      username: "secretplayer",
      displayName: "SecretPlayer",
      avatarUrl: null,
      bio: "Top secret",
      favoriteAgent: "Jett",
      favoriteRole: "Duelista",
      collectorTitle: "Main Jett",
      isProfilePublic: false,
      level: 5,
      xp: 1200,
      createdAt: new Date("2026-02-01T00:00:00Z"),
      stats: {
        uniqueCardsCount: 30,
        totalCardsCount: 55,
        legendaryCardsCount: 2,
        completedCollectionsCount: 1,
        packsOpenedCount: 15,
        albumCompletionBps: 4500,
      },
    };

    const repo: UsersRepository = {
      findProfileByUsername: vi.fn().mockImplementation(async (name: string) =>
        name.toLowerCase() === "secretplayer" ? privateStored : null,
      ),
      updatePreferences: vi.fn().mockResolvedValue({
        isProfilePublic: false,
        bio: "Updated",
        favoriteAgent: "Jett",
        favoriteRole: "Duelista",
        collectorTitle: "Cazador de Legendarias",
      }),
    };

    // Anonymous blocked
    await expect(getVisibleProfileByUsername("secretplayer", null, repo)).rejects.toThrow(
      ForbiddenError,
    );

    // Another USER blocked (anti-IDOR)
    await expect(
      getVisibleProfileByUsername("secretplayer", makeAuthContext({ id: "other-user" }), repo),
    ).rejects.toThrow(ForbiddenError);

    // Owner allowed
    const ownerView = await getVisibleProfileByUsername(
      "secretplayer",
      makeAuthContext({ id: "owner-1" }),
      repo,
    );
    expect(ownerView.isOwner).toBe(true);
    expect(ownerView.stats.albumCompletionPct).toBe(45);

    // ADMIN allowed
    const adminView = await getVisibleProfileByUsername(
      "secretplayer",
      makeAuthContext({ id: "admin-9", roles: ["USER", "ADMIN"] }),
      repo,
    );
    expect(adminView.isOwner).toBe(false);
    expect(adminView.username).toBe("secretplayer");

    // Non-existent returns 404
    await expect(getVisibleProfileByUsername("nobody", null, repo)).rejects.toThrow(NotFoundError);

    // Preferences update validation (avatarUrl & nickname cannot be overridden by client)
    await expect(updateOwnPreferences("owner-1", {}, repo)).rejects.toThrow();
    const updated = await updateOwnPreferences(
      "owner-1",
      {
        isProfilePublic: false,
        bio: "Updated",
        favoriteAgent: "Jett",
        favoriteRole: "Duelista",
        collectorTitle: "Cazador de Legendarias",
      },
      repo,
    );
    expect(updated).toEqual({
      isProfilePublic: false,
      bio: "Updated",
      favoriteAgent: "Jett",
      favoriteRole: "Duelista",
      collectorTitle: "Cazador de Legendarias",
    });
  });
});
