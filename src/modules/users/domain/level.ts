/**
 * Computes collector level from total accumulated XP.
 * Threshold to reach level L+1 scales smoothly: 100 * L^1.5 (rounded).
 */
export function xpRequiredForNextLevel(currentLevel: number): number {
  if (!Number.isInteger(currentLevel) || currentLevel < 1) {
    throw new RangeError("currentLevel must be an integer >= 1");
  }
  return Math.round(100 * Math.pow(currentLevel, 1.5));
}

export function computeLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeXp;

  while (true) {
    const needed = xpRequiredForNextLevel(level);
    if (remaining < needed) {
      return {
        level,
        currentLevelXp: remaining,
        nextLevelXp: needed,
        progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
      };
    }
    remaining -= needed;
    level += 1;
  }
}
