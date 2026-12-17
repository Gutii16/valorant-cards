import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/http/errors";
import {
  canExecuteLiveTwitchRewards,
  computeTwitchEventSubSignature,
  extractTwitchActorId,
  matchesEventSubRuleConditions,
  TWITCH_EVENTSUB_MAX_TIMESTAMP_DRIFT_MS,
  TWITCH_HEADERS,
  verifyTwitchEventSubRequest,
} from "@/modules/twitch/domain/eventsub";

describe("Twitch EventSub HMAC-SHA256 & anti-replay verification", () => {
  const secret = "twitch-eventsub-test-secret-0123456789";
  const nowMs = Date.parse("2026-06-01T12:00:00.000Z");

  function buildSignedHeaders(params: {
    messageId?: string;
    timestamp?: string;
    rawBody: string;
    secretOverride?: string;
    messageType?: string;
    subscriptionType?: string;
  }): Headers {
    const messageId = params.messageId ?? "msg-uuid-123";
    const timestamp = params.timestamp ?? "2026-06-01T11:58:00.000Z";
    const sig = computeTwitchEventSubSignature(
      params.secretOverride ?? secret,
      messageId,
      timestamp,
      params.rawBody,
    );
    const headers = new Headers();
    headers.set(TWITCH_HEADERS.MESSAGE_ID, messageId);
    headers.set(TWITCH_HEADERS.MESSAGE_TIMESTAMP, timestamp);
    headers.set(TWITCH_HEADERS.MESSAGE_SIGNATURE, sig);
    headers.set(TWITCH_HEADERS.MESSAGE_TYPE, params.messageType ?? "notification");
    headers.set(TWITCH_HEADERS.SUBSCRIPTION_TYPE, params.subscriptionType ?? "channel.subscribe");
    return headers;
  }

  it("verifies authentic Twitch EventSub requests cleanly", () => {
    const rawBody = JSON.stringify({ event: { user_id: "555" } });
    const headers = buildSignedHeaders({ rawBody });

    const verified = verifyTwitchEventSubRequest({ headers, rawBody, secret, nowMs });
    expect(verified.messageId).toBe("msg-uuid-123");
    expect(verified.messageType).toBe("notification");
    expect(verified.subscriptionType).toBe("channel.subscribe");
  });

  it("rejects tampered body, wrong secret, or missing headers with 403 ForbiddenError", () => {
    const rawBody = JSON.stringify({ event: { user_id: "555" } });
    const headers = buildSignedHeaders({ rawBody });

    // Tampered payload
    expect(() =>
      verifyTwitchEventSubRequest({
        headers,
        rawBody: JSON.stringify({ event: { user_id: "999" } }),
        secret,
        nowMs,
      }),
    ).toThrow(ForbiddenError);

    // Wrong secret
    const wrongSecretHeaders = buildSignedHeaders({ rawBody, secretOverride: "wrong-secret" });
    expect(() =>
      verifyTwitchEventSubRequest({
        headers: wrongSecretHeaders,
        rawBody,
        secret,
        nowMs,
      }),
    ).toThrow(ForbiddenError);

    // Missing signature header
    const missingSig = new Headers(headers);
    missingSig.delete(TWITCH_HEADERS.MESSAGE_SIGNATURE);
    expect(() =>
      verifyTwitchEventSubRequest({ headers: missingSig, rawBody, secret, nowMs }),
    ).toThrow(ForbiddenError);
  });

  it("rejects replayed timestamps outside the 10-minute Twitch window", () => {
    const rawBody = JSON.stringify({ event: { user_id: "555" } });
    const staleTs = new Date(nowMs - TWITCH_EVENTSUB_MAX_TIMESTAMP_DRIFT_MS - 1000).toISOString();
    const futureTs = new Date(nowMs + TWITCH_EVENTSUB_MAX_TIMESTAMP_DRIFT_MS + 1000).toISOString();

    expect(() =>
      verifyTwitchEventSubRequest({
        headers: buildSignedHeaders({ rawBody, timestamp: staleTs }),
        rawBody,
        secret,
        nowMs,
      }),
    ).toThrow(ForbiddenError);

    expect(() =>
      verifyTwitchEventSubRequest({
        headers: buildSignedHeaders({ rawBody, timestamp: futureTs }),
        rawBody,
        secret,
        nowMs,
      }),
    ).toThrow(ForbiddenError);
  });
});

describe("Twitch EventSub actor extraction, rule matching & live safety switch", () => {
  it("extracts canonical Twitch IDs for all 4 supported event types", () => {
    expect(extractTwitchActorId("channel.follow", { user_id: "101" })).toBe("101");
    expect(extractTwitchActorId("channel.subscribe", { user_id: "202" })).toBe("202");
    expect(extractTwitchActorId("channel.subscription.message", { user_id: "303" })).toBe("303");
    expect(extractTwitchActorId("channel.raid", { from_broadcaster_user_id: "404" })).toBe("404");
  });

  it("evaluates raid viewer threshold and subscription tier/gift conditions", () => {
    expect(
      matchesEventSubRuleConditions("channel.raid", { minViewers: 10 }, { viewers: 8 }),
    ).toBe(false);
    expect(
      matchesEventSubRuleConditions("channel.raid", { minViewers: 10 }, { viewers: 15 }),
    ).toBe(true);

    expect(
      matchesEventSubRuleConditions(
        "channel.subscribe",
        { minTier: 2000, ignoreGifts: true },
        { tier: "1000", is_gift: false },
      ),
    ).toBe(false);
    expect(
      matchesEventSubRuleConditions(
        "channel.subscribe",
        { minTier: 1000, ignoreGifts: true },
        { tier: "1000", is_gift: true },
      ),
    ).toBe(false);
    expect(
      matchesEventSubRuleConditions(
        "channel.subscribe",
        { minTier: 1000, ignoreGifts: true },
        { tier: "2000", is_gift: false },
      ),
    ).toBe(true);
  });

  it("keeps live rewards disabled until secret, env flag, and DB setting are ALL true", () => {
    expect(
      canExecuteLiveTwitchRewards({ secretConfigured: true, envLiveFlag: false, dbLiveFlag: true }),
    ).toBe(false);
    expect(
      canExecuteLiveTwitchRewards({ secretConfigured: true, envLiveFlag: true, dbLiveFlag: false }),
    ).toBe(false);
    expect(
      canExecuteLiveTwitchRewards({ secretConfigured: false, envLiveFlag: true, dbLiveFlag: true }),
    ).toBe(false);
    expect(
      canExecuteLiveTwitchRewards({ secretConfigured: true, envLiveFlag: true, dbLiveFlag: true }),
    ).toBe(true);
  });
});
