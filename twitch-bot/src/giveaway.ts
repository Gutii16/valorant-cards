import crypto from "node:crypto";

export interface GiveawayPackOption {
  alias: string;
  label: string;
  weight: number; // Percentage weight (sums to 100)
}

export interface GiveawayParticipant {
  twitchId: string;
  username: string;
  displayName: string;
}

export const GIVEAWAY_RANDOM_PACK_POOL: readonly GiveawayPackOption[] = [
  { alias: "basico", label: "Pack Táctico Básico", weight: 35 },
  { alias: "oro", label: "Pack División Oro", weight: 25 },
  { alias: "diamante", label: "Pack Élite Diamante", weight: 18 },
  { alias: "ascenso", label: "Pack Ascenso GutaCrew", weight: 12 },
  { alias: "inmortal", label: "Pack Sangre Inmortal", weight: 7 },
  { alias: "radiante", label: "Pack Top 1 Radiante", weight: 3 },
];

const EXPLICIT_PACK_LABELS: Record<string, { alias: string; label: string }> = {
  basico: { alias: "basico", label: "Pack Táctico Básico" },
  básico: { alias: "basico", label: "Pack Táctico Básico" },
  basic: { alias: "basico", label: "Pack Táctico Básico" },
  oro: { alias: "oro", label: "Pack División Oro" },
  premium: { alias: "oro", label: "Pack División Oro" },
  diamante: { alias: "diamante", label: "Pack Élite Diamante" },
  especial: { alias: "diamante", label: "Pack Élite Diamante" },
  ascenso: { alias: "ascenso", label: "Pack Ascenso GutaCrew" },
  ascendente: { alias: "ascenso", label: "Pack Ascenso GutaCrew" },
  gutacrew: { alias: "ascenso", label: "Pack Ascenso GutaCrew" },
  evento: { alias: "ascenso", label: "Pack Ascenso GutaCrew" },
  inmortal: { alias: "inmortal", label: "Pack Sangre Inmortal" },
  legendario: { alias: "inmortal", label: "Pack Sangre Inmortal" },
  radiante: { alias: "radiante", label: "Pack Top 1 Radiante" },
  supremo: { alias: "radiante", label: "Pack Top 1 Radiante" },
  top1: { alias: "radiante", label: "Pack Top 1 Radiante" },
  elegir: { alias: "elegir", label: "Pack a elegir (cualquier calidad)" },
};

export type ParsedSorteoCommand =
  | { action: "close" }
  | { action: "cancel" }
  | { action: "status" }
  | { action: "instant"; packAlias: string | "aleatorio"; packLabel: string; quantity: number }
  | { action: "global_drop"; packAlias: string | "aleatorio"; packLabel: string; quantity: number }
  | {
      action: "start";
      packAlias: string | "aleatorio";
      packLabel: string;
      quantity: number;
      durationSeconds: number;
    };

/**
 * Parses `!sorteo` arguments flexibly:
 *  - `!sorteo`                      -> start 60s giveaway for 1 random pack (Ruleta)
 *  - `!sorteo 90`                   -> start 90s giveaway for 1 random pack
 *  - `!sorteo inmortal`             -> start 60s giveaway for 1 Pack Sangre Inmortal
 *  - `!sorteo oro 2 45`             -> start 45s giveaway for 2x Pack División Oro
 *  - `!sorteo cerrar`               -> close immediately & pick winner
 *  - `!sorteo cancelar`             -> cancel active giveaway
 *  - `!sorteo estado`               -> report current entries
 *  - `!sorteo ya [pack] [cantidad]` -> instant random winner from active chatters
 */
export function parseSorteoArgs(args: string[]): ParsedSorteoCommand {
  const first = (args[0] ?? "").trim().toLowerCase();

  if (first === "cerrar" || first === "fin" || first === "resolver" || first === "end") {
    return { action: "close" };
  }
  if (first === "cancelar" || first === "cancel" || first === "stop") {
    return { action: "cancel" };
  }
  if (first === "estado" || first === "status" || first === "info") {
    return { action: "status" };
  }

  if (first === "global" || first === "todos" || first === "all") {
    const packArg = (args[1] ?? "").trim().toLowerCase();
    const qtyArg = Number.parseInt(args[2] ?? "1", 10);
    const matched = EXPLICIT_PACK_LABELS[packArg];
    const quantity = Number.isFinite(qtyArg) ? Math.max(1, Math.min(3, qtyArg)) : 1;
    return {
      action: "global_drop",
      packAlias: matched ? matched.alias : "aleatorio",
      packLabel: matched ? matched.label : "Pack Aleatorio (Ruleta)",
      quantity,
    };
  }

  if (first === "ya" || first === "drop" || first === "rapido" || first === "rápido") {
    const packArg = (args[1] ?? "").trim().toLowerCase();
    const qtyArg = Number.parseInt(args[2] ?? "1", 10);
    const matched = EXPLICIT_PACK_LABELS[packArg];
    const quantity = Number.isFinite(qtyArg) ? Math.max(1, Math.min(5, qtyArg)) : 1;
    return {
      action: "instant",
      packAlias: matched ? matched.alias : "aleatorio",
      packLabel: matched ? matched.label : "Pack Aleatorio (Ruleta)",
      quantity,
    };
  }

  // `!sorteo 90` (numeric first argument = duration in seconds)
  if (first && /^\d+$/.test(first)) {
    const secs = Math.max(15, Math.min(300, Number.parseInt(first, 10)));
    return {
      action: "start",
      packAlias: "aleatorio",
      packLabel: "Pack Aleatorio (Ruleta)",
      quantity: 1,
      durationSeconds: secs,
    };
  }

  const matched = EXPLICIT_PACK_LABELS[first];
  const isExplicitRandom = first === "aleatorio" || first === "ruleta" || first === "random" || !first;

  let quantity = 1;
  let durationSeconds = 60;

  if (matched || isExplicitRandom) {
    const arg2 = args[1]?.trim();
    const arg3 = args[2]?.trim();
    if (arg2 && /^\d+$/.test(arg2)) {
      const n2 = Number.parseInt(arg2, 10);
      if (arg3 && /^\d+$/.test(arg3)) {
        quantity = Math.max(1, Math.min(5, n2));
        durationSeconds = Math.max(15, Math.min(300, Number.parseInt(arg3, 10)));
      } else if (n2 >= 15) {
        durationSeconds = Math.max(15, Math.min(300, n2));
      } else {
        quantity = Math.max(1, Math.min(5, n2));
      }
    }
  }

  return {
    action: "start",
    packAlias: matched ? matched.alias : "aleatorio",
    packLabel: matched ? matched.label : "Pack Aleatorio (Ruleta)",
    quantity,
    durationSeconds,
  };
}

export function rollRandomGiveawayPack(
  randomIntFn: (min: number, maxExclusive: number) => number = crypto.randomInt,
): GiveawayPackOption {
  const totalWeight = GIVEAWAY_RANDOM_PACK_POOL.reduce((acc, item) => acc + item.weight, 0);
  const roll = randomIntFn(0, totalWeight);
  let cursor = 0;
  for (const option of GIVEAWAY_RANDOM_PACK_POOL) {
    cursor += option.weight;
    if (roll < cursor) {
      return option;
    }
  }
  return GIVEAWAY_RANDOM_PACK_POOL[0]!;
}

export function pickRandomParticipant<T>(
  participants: readonly T[],
  randomIntFn: (min: number, maxExclusive: number) => number = crypto.randomInt,
): T | null {
  if (participants.length === 0) return null;
  const idx = randomIntFn(0, participants.length);
  return participants[idx] ?? null;
}
