import crypto from "node:crypto";

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Cryptographically secure integer in range [min, maxExclusive).
 * Exclusively used on the server for rarity and card rolls.
 */
export function secureRandomInt(min: number, maxExclusive: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(maxExclusive) || maxExclusive <= min) {
    throw new RangeError(`Invalid range [${min}, ${maxExclusive})`);
  }
  return crypto.randomInt(min, maxExclusive);
}

export function hashIpAddress(ip: string | null | undefined, salt: string): string | null {
  if (!ip) {
    return null;
  }
  return sha256Hex(`${salt}:${ip.trim()}`);
}
