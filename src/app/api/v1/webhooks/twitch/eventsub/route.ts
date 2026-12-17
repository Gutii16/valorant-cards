import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { AppError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { extractClientIp } from "@/lib/security/csrf";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";
import { verifyTwitchEventSubRequest } from "@/modules/twitch/domain/eventsub";
import { processVerifiedEventSubNotification } from "@/modules/twitch/infrastructure/eventsub.repository";

const webhookRateLimiter = new SlidingWindowRateLimiter(120, 60_000);

/**
 * Server-to-server Twitch EventSub webhook receiver.
 * Never trusts browser input; verifies raw body HMAC-SHA256, 10-minute timestamp window,
 * and deduplicates strictly by Twitch-Eventsub-Message-Id.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = extractClientIp(request) ?? "unknown";
    webhookRateLimiter.consume(`eventsub:${ip}`);

    const rawSecret = process.env.TWITCH_EVENTSUB_SECRET ?? "";
    if (!rawSecret || rawSecret.length < 10) {
      throw new AppError(
        "Twitch EventSub secret no configurado en el servidor.",
        "INTERNAL_ERROR",
        503,
      );
    }

    // Must read raw bytes BEFORE JSON.parse for exact HMAC-SHA256 verification
    const rawBody = await request.text();
    const verified = verifyTwitchEventSubRequest({
      headers: request.headers,
      rawBody,
      secret: rawSecret,
    });

    let parsedBody: Record<string, unknown>;
    try {
      parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      throw new ValidationError("Payload JSON de Twitch EventSub malformado.");
    }

    // 1. Twitch Webhook Challenge Verification
    if (verified.messageType === "webhook_callback_verification") {
      const challenge = parsedBody.challenge;
      if (typeof challenge !== "string" || challenge.length === 0) {
        throw new ValidationError("Challenge de EventSub ausente.");
      }
      return new NextResponse(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    // 2. Twitch Subscription Revocation
    if (verified.messageType === "revocation") {
      return new NextResponse(null, { status: 204 });
    }

    // 3. Verified EventSub Notification
    const eventPayload =
      parsedBody.event && typeof parsedBody.event === "object"
        ? (parsedBody.event as Record<string, unknown>)
        : {};

    const subscriptionObj =
      parsedBody.subscription && typeof parsedBody.subscription === "object"
        ? (parsedBody.subscription as Record<string, unknown>)
        : {};

    const subscriptionType =
      verified.subscriptionType ||
      (typeof subscriptionObj.type === "string" ? subscriptionObj.type : "");

    const env = getServerEnv();
    const result = await processVerifiedEventSubNotification({
      messageId: verified.messageId,
      subscriptionType,
      messageTimestamp: verified.messageTimestamp,
      eventPayload,
      secretConfigured: Boolean(rawSecret),
      envLiveFlag: env.TWITCH_EVENTSUB_LIVE_REWARDS_ENABLED,
    });

    return apiOk(result, { status: 200, requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
