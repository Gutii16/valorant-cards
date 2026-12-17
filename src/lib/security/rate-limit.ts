import { RateLimitError } from "@/lib/http/errors";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, nowMs = Date.now()): { allowed: boolean; remaining: number; resetAt: number } {
    this.pruneIfNeeded(nowMs);
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= nowMs) {
      const resetAt = nowMs + this.windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: Math.max(0, this.maxRequests - 1), resetAt };
    }

    if (existing.count >= this.maxRequests) {
      return { allowed: false, remaining: 0, resetAt: existing.resetAt };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - existing.count),
      resetAt: existing.resetAt,
    };
  }

  consume(key: string, nowMs = Date.now()): void {
    const result = this.check(key, nowMs);
    if (!result.allowed) {
      throw new RateLimitError();
    }
  }

  reset(): void {
    this.buckets.clear();
  }

  private pruneIfNeeded(nowMs: number): void {
    if (this.buckets.size < 2000) return;
    for (const [k, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= nowMs) {
        this.buckets.delete(k);
      }
    }
  }
}

export const authRateLimiter = new SlidingWindowRateLimiter(20, 60_000);
export const mutationRateLimiter = new SlidingWindowRateLimiter(30, 60_000);
