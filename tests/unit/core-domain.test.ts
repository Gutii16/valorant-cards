import { describe, expect, it } from "vitest";
import {
  canTransitionTradeStatus,
  isTerminalTradeStatus,
} from "@/modules/trades/domain/state-machine";
import { computeLevelFromXp, xpRequiredForNextLevel } from "@/modules/users/domain/level";
import {
  generateOpaqueToken,
  sha256Hex,
  timingSafeEqualStrings,
} from "@/lib/security/crypto";
import { parseServerEnv } from "@/lib/env";

describe("Trade state machine", () => {
  it("allows valid transitions from PENDING", () => {
    expect(canTransitionTradeStatus("PENDING", "ACCEPTED")).toBe(true);
    expect(canTransitionTradeStatus("PENDING", "REJECTED")).toBe(true);
    expect(canTransitionTradeStatus("PENDING", "CANCELLED")).toBe(true);
    expect(canTransitionTradeStatus("PENDING", "EXPIRED")).toBe(true);
    expect(canTransitionTradeStatus("PENDING", "PENDING")).toBe(false);
  });

  it("treats resolved states as terminal", () => {
    expect(isTerminalTradeStatus("PENDING")).toBe(false);
    expect(isTerminalTradeStatus("ACCEPTED")).toBe(true);
    expect(isTerminalTradeStatus("REJECTED")).toBe(true);
    expect(isTerminalTradeStatus("CANCELLED")).toBe(true);
    expect(isTerminalTradeStatus("EXPIRED")).toBe(true);
    expect(canTransitionTradeStatus("ACCEPTED", "CANCELLED")).toBe(false);
  });
});

describe("Level and XP progression", () => {
  it("starts at level 1 and levels up monotonically", () => {
    expect(computeLevelFromXp(0)).toEqual({
      level: 1,
      currentLevelXp: 0,
      nextLevelXp: 100,
      progressPct: 0,
    });

    const lvl2 = computeLevelFromXp(100);
    expect(lvl2.level).toBe(2);
    expect(lvl2.currentLevelXp).toBe(0);
    expect(xpRequiredForNextLevel(2)).toBeGreaterThan(xpRequiredForNextLevel(1));
  });
});

describe("Security & environment validation", () => {
  it("hashes tokens deterministically and compares in constant time", () => {
    const token = generateOpaqueToken(32);
    expect(token.length).toBeGreaterThanOrEqual(40);
    const hashA = sha256Hex(token);
    const hashB = sha256Hex(token);
    expect(hashA).toHaveLength(64);
    expect(timingSafeEqualStrings(hashA, hashB)).toBe(true);
    expect(timingSafeEqualStrings(hashA, `${hashA}0`)).toBe(false);
  });

  it("rejects insecure default SESSION_SECRET in production", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
      } as NodeJS.ProcessEnv),
    ).toThrow(/SESSION_SECRET/);
  });

  it("parses valid server environment cleanly", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
      SESSION_SECRET: "a".repeat(64),
    } as NodeJS.ProcessEnv);
    expect(env.DATABASE_POOL_MAX).toBe(10);
    expect(env.TWITCH_EVENTSUB_LIVE_REWARDS_ENABLED).toBe(false);
  });
});
