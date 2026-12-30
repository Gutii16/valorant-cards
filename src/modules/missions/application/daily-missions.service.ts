import { and, eq, gte, inArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db/client";

export const ALL_MISSION_CODES = [
  "OPEN_3_PACKS",
  "OPEN_5_PACKS",
  "DISCOVER_3_NEW",
  "PULL_2_RARE_PLUS",
  "PULL_1_EPIC_PLUS",
  "RECYCLE_5_DUPS",
  "PROPOSE_1_TRADE",
  "COMPLETE_1_TRADE",
  "WEEKLY_OPEN_15_PACKS",
  "WEEKLY_OPEN_25_PACKS",
  "WEEKLY_DISCOVER_12_NEW",
  "WEEKLY_PULL_8_RARE_PLUS",
  "WEEKLY_PULL_3_EPIC_PLUS",
  "WEEKLY_COMPLETE_5_TRADES",
  "WEEKLY_RECYCLE_25_DUPS",
] as const;

export type MissionCode = (typeof ALL_MISSION_CODES)[number];

export interface DailyMissionDto {
  code: MissionCode;
  cadence: "DAILY" | "WEEKLY";
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string | null;
  completed: boolean;
  claimed: boolean;
}

export interface AllMissionsBonusDto {
  code: "ALL_MISSIONS_BONUS";
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string;
  rewardPackCount: number;
  completed: boolean;
  claimed: boolean;
}

interface MissionDef {
  code: MissionCode;
  cadence: "DAILY" | "WEEKLY";
  group: "packs" | "discover" | "rarity" | "recycle" | "trade";
  title: string;
  description: string;
  target: number;
  rewardLabel: string;
  rewardGutocoins: number;
  rewardPackCode: string | null;
}

const DAILY_MISSION_POOL: MissionDef[] = [
  {
    code: "OPEN_3_PACKS",
    cadence: "DAILY",
    group: "packs",
    title: "Abre 3 packs hoy",
    description: "Desde la web o con !vc pack en Twitch.",
    target: 3,
    rewardLabel: "+60 GC",
    rewardGutocoins: 60,
    rewardPackCode: null,
  },
  {
    code: "OPEN_5_PACKS",
    cadence: "DAILY",
    group: "packs",
    title: "Racha de 5 packs hoy",
    description: "Abre 5 sobres hoy entre la web y Twitch.",
    target: 5,
    rewardLabel: "+100 GC",
    rewardGutocoins: 100,
    rewardPackCode: null,
  },
  {
    code: "DISCOVER_3_NEW",
    cadence: "DAILY",
    group: "discover",
    title: "Descubre 3 cartas nuevas",
    description: "Añade 3 cartas que no tenías todavía en tu álbum.",
    target: 3,
    rewardLabel: "+75 GC",
    rewardGutocoins: 75,
    rewardPackCode: null,
  },
  {
    code: "PULL_2_RARE_PLUS",
    cadence: "DAILY",
    group: "rarity",
    title: "Consigue 2 Raras o más",
    description: "Saca 2 cartas Raras, Épicas o Legendarias hoy.",
    target: 2,
    rewardLabel: "+80 GC",
    rewardGutocoins: 80,
    rewardPackCode: null,
  },
  {
    code: "PULL_1_EPIC_PLUS",
    cadence: "DAILY",
    group: "rarity",
    title: "Caza 1 Épica o Legendaria",
    description: "Consigue al menos 1 carta Épica o Legendaria hoy.",
    target: 1,
    rewardLabel: "1x Pack Táctico Básico",
    rewardGutocoins: 0,
    rewardPackCode: "BASIC_PACK",
  },
  {
    code: "RECYCLE_5_DUPS",
    cadence: "DAILY",
    group: "recycle",
    title: "Recicla 5 repetidas",
    description: "Usa el reciclaje de duplicados en /inventory.",
    target: 5,
    rewardLabel: "+50 GC",
    rewardGutocoins: 50,
    rewardPackCode: null,
  },
  {
    code: "PROPOSE_1_TRADE",
    cadence: "DAILY",
    group: "trade",
    title: "Propón 1 intercambio",
    description: "Envía una oferta de intercambio a otro coleccionista en /trades.",
    target: 1,
    rewardLabel: "+45 GC",
    rewardGutocoins: 45,
    rewardPackCode: null,
  },
  {
    code: "COMPLETE_1_TRADE",
    cadence: "DAILY",
    group: "trade",
    title: "Completa 1 intercambio",
    description: "Acepta o completa un trade en /trades.",
    target: 1,
    rewardLabel: "1x Pack Táctico Básico",
    rewardGutocoins: 0,
    rewardPackCode: "BASIC_PACK",
  },
];

const WEEKLY_MISSION_POOL: MissionDef[] = [
  {
    code: "WEEKLY_OPEN_15_PACKS",
    cadence: "WEEKLY",
    group: "packs",
    title: "Abre 15 packs esta semana",
    description: "Acumula 15 aperturas entre la web y !vc pack en Twitch.",
    target: 15,
    rewardLabel: "1x Pack División Platino",
    rewardGutocoins: 0,
    rewardPackCode: "PREMIUM_PACK",
  },
  {
    code: "WEEKLY_OPEN_25_PACKS",
    cadence: "WEEKLY",
    group: "packs",
    title: "Maratón: 25 packs semanales",
    description: "Abre 25 packs durante esta semana.",
    target: 25,
    rewardLabel: "1x Pack Especial",
    rewardGutocoins: 0,
    rewardPackCode: "SPECIAL_PACK",
  },
  {
    code: "WEEKLY_DISCOVER_12_NEW",
    cadence: "WEEKLY",
    group: "discover",
    title: "Descubre 12 cartas nuevas",
    description: "Desbloquea 12 espacios nuevos en tu álbum esta semana.",
    target: 12,
    rewardLabel: "+220 GC",
    rewardGutocoins: 220,
    rewardPackCode: null,
  },
  {
    code: "WEEKLY_PULL_8_RARE_PLUS",
    cadence: "WEEKLY",
    group: "rarity",
    title: "Saca 8 Raras o superiores",
    description: "Consigue 8 cartas Raras, Épicas o Legendarias esta semana.",
    target: 8,
    rewardLabel: "1x Pack División Platino",
    rewardGutocoins: 0,
    rewardPackCode: "PREMIUM_PACK",
  },
  {
    code: "WEEKLY_PULL_3_EPIC_PLUS",
    cadence: "WEEKLY",
    group: "rarity",
    title: "Saca 3 Épicas o Legendarias",
    description: "Consigue 3 cartas de alta rareza esta semana.",
    target: 3,
    rewardLabel: "1x Pack Especial",
    rewardGutocoins: 0,
    rewardPackCode: "SPECIAL_PACK",
  },
  {
    code: "WEEKLY_COMPLETE_5_TRADES",
    cadence: "WEEKLY",
    group: "trade",
    title: "Completa 5 intercambios",
    description: "Cierra 5 intercambios aceptados esta semana en /trades.",
    target: 5,
    rewardLabel: "+250 GC",
    rewardGutocoins: 250,
    rewardPackCode: null,
  },
  {
    code: "WEEKLY_RECYCLE_25_DUPS",
    cadence: "WEEKLY",
    group: "recycle",
    title: "Recicla 25 repetidas",
    description: "Recicla 25 cartas duplicadas esta semana en /inventory.",
    target: 25,
    rewardLabel: "1x Pack Especial",
    rewardGutocoins: 0,
    rewardPackCode: "SPECIAL_PACK",
  },
];

export const ALL_MISSIONS_BONUS_DEF = {
  code: "ALL_MISSIONS_BONUS" as const,
  title: "Gran Premio · Todas las Misiones",
  description: "Completa las 6 misiones activas (3 diarias + 3 semanales) para desbloquear este cofre.",
  rewardLabel: "3x Pack División Platino + 250 GC",
  rewardGutocoins: 250,
  rewardPackCode: "PREMIUM_PACK",
  rewardPackCount: 3,
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickRotatingMissions(pool: MissionDef[], count: number, seedKey: string): MissionDef[] {
  let state = hashSeed(seedKey) || 1;
  const nextRand = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0xffffffff;
  };

  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }

  // Pick missions from distinct activity groups so each day/week feels varied and balanced
  const picked: MissionDef[] = [];
  const usedGroups = new Set<MissionDef["group"]>();
  for (const item of shuffled) {
    if (picked.length >= count) break;
    if (!usedGroups.has(item.group)) {
      usedGroups.add(item.group);
      picked.push(item);
    }
  }
  return picked;
}

function getTodayUtcDateKey(): { dateKey: string; startOfDay: Date } {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const startOfDay = new Date(`${dateKey}T00:00:00.000Z`);
  return { dateKey, startOfDay };
}

function getCurrentUtcWeekKey(): { weekKey: string; startOfWeek: Date } {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday, 0, 0, 0),
  );
  const weekKey = `W-${monday.toISOString().slice(0, 10)}`;
  return { weekKey, startOfWeek: monday };
}

export async function computeDailyMissionsForUser(userId: string): Promise<{
  dateKey: string;
  weekKey: string;
  missions: DailyMissionDto[];
  allMissionsBonus: AllMissionsBonusDto;
}> {
  const { dateKey, startOfDay } = getTodayUtcDateKey();
  const { weekKey, startOfWeek } = getCurrentUtcWeekKey();
  const db = getDb();

  const activeDailyDefs = pickRotatingMissions(DAILY_MISSION_POOL, 3, `daily:${dateKey}`);
  const activeWeeklyDefs = pickRotatingMissions(WEEKLY_MISSION_POOL, 3, `weekly:${weekKey}`);
  const activeDefs = [...activeDailyDefs, ...activeWeeklyDefs];

  const [
    packsDayRow,
    packsWeekRow,
    recycleDayRow,
    recycleWeekRow,
    tradesCompletedDayRow,
    tradesCompletedWeekRow,
    tradesProposedDayRow,
    itemStatsDayRow,
    itemStatsWeekRow,
    claimedRows,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.packOpenings)
      .where(
        and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfDay)),
      ),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.packOpenings)
      .where(
        and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfWeek)),
      ),
    db
      .select({ total: sql<number>`COALESCE(SUM(ABS(${schema.inventoryMovements.delta})), 0)::int` })
      .from(schema.inventoryMovements)
      .where(
        and(
          eq(schema.inventoryMovements.userId, userId),
          inArray(schema.inventoryMovements.movementType, ["DUPLICATE_RECYCLE", "CRAFT_CONSUME"]),
          gte(schema.inventoryMovements.createdAt, startOfDay),
        ),
      ),
    db
      .select({ total: sql<number>`COALESCE(SUM(ABS(${schema.inventoryMovements.delta})), 0)::int` })
      .from(schema.inventoryMovements)
      .where(
        and(
          eq(schema.inventoryMovements.userId, userId),
          inArray(schema.inventoryMovements.movementType, ["DUPLICATE_RECYCLE", "CRAFT_CONSUME"]),
          gte(schema.inventoryMovements.createdAt, startOfWeek),
        ),
      ),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.trades)
      .where(
        and(
          or(eq(schema.trades.initiatorUserId, userId), eq(schema.trades.recipientUserId, userId)),
          eq(schema.trades.status, "ACCEPTED"),
          gte(schema.trades.resolvedAt, startOfDay),
        ),
      ),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.trades)
      .where(
        and(
          or(eq(schema.trades.initiatorUserId, userId), eq(schema.trades.recipientUserId, userId)),
          eq(schema.trades.status, "ACCEPTED"),
          gte(schema.trades.resolvedAt, startOfWeek),
        ),
      ),
    db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(schema.trades)
      .where(
        and(eq(schema.trades.initiatorUserId, userId), gte(schema.trades.createdAt, startOfDay)),
      ),
    db
      .select({
        newDiscoveries: sql<number>`COUNT(*) FILTER (WHERE ${schema.packOpeningItems.wasNewDiscovery} = true)::int`,
        rarePlus: sql<number>`COUNT(*) FILTER (WHERE ${schema.rarities.code} IN ('RARE', 'EPIC', 'LEGENDARY'))::int`,
        epicPlus: sql<number>`COUNT(*) FILTER (WHERE ${schema.rarities.code} IN ('EPIC', 'LEGENDARY'))::int`,
      })
      .from(schema.packOpeningItems)
      .innerJoin(
        schema.packOpenings,
        eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id),
      )
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfDay)),
      ),
    db
      .select({
        newDiscoveries: sql<number>`COUNT(*) FILTER (WHERE ${schema.packOpeningItems.wasNewDiscovery} = true)::int`,
        rarePlus: sql<number>`COUNT(*) FILTER (WHERE ${schema.rarities.code} IN ('RARE', 'EPIC', 'LEGENDARY'))::int`,
        epicPlus: sql<number>`COUNT(*) FILTER (WHERE ${schema.rarities.code} IN ('EPIC', 'LEGENDARY'))::int`,
      })
      .from(schema.packOpeningItems)
      .innerJoin(
        schema.packOpenings,
        eq(schema.packOpeningItems.packOpeningId, schema.packOpenings.id),
      )
      .innerJoin(schema.cards, eq(schema.packOpeningItems.cardId, schema.cards.id))
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .where(
        and(eq(schema.packOpenings.userId, userId), gte(schema.packOpenings.openedAt, startOfWeek)),
      ),
    db
      .select({
        missionCode: schema.userDailyMissionClaims.missionCode,
        missionDate: schema.userDailyMissionClaims.missionDate,
      })
      .from(schema.userDailyMissionClaims)
      .where(
        and(
          eq(schema.userDailyMissionClaims.userId, userId),
          inArray(schema.userDailyMissionClaims.missionDate, [dateKey, weekKey]),
        ),
      ),
  ]);

  const progressByCode: Record<MissionCode, number> = {
    OPEN_3_PACKS: packsDayRow[0]?.count ?? 0,
    OPEN_5_PACKS: packsDayRow[0]?.count ?? 0,
    DISCOVER_3_NEW: itemStatsDayRow[0]?.newDiscoveries ?? 0,
    PULL_2_RARE_PLUS: itemStatsDayRow[0]?.rarePlus ?? 0,
    PULL_1_EPIC_PLUS: itemStatsDayRow[0]?.epicPlus ?? 0,
    RECYCLE_5_DUPS: recycleDayRow[0]?.total ?? 0,
    PROPOSE_1_TRADE: tradesProposedDayRow[0]?.count ?? 0,
    COMPLETE_1_TRADE: tradesCompletedDayRow[0]?.count ?? 0,
    WEEKLY_OPEN_15_PACKS: packsWeekRow[0]?.count ?? 0,
    WEEKLY_OPEN_25_PACKS: packsWeekRow[0]?.count ?? 0,
    WEEKLY_DISCOVER_12_NEW: itemStatsWeekRow[0]?.newDiscoveries ?? 0,
    WEEKLY_PULL_8_RARE_PLUS: itemStatsWeekRow[0]?.rarePlus ?? 0,
    WEEKLY_PULL_3_EPIC_PLUS: itemStatsWeekRow[0]?.epicPlus ?? 0,
    WEEKLY_COMPLETE_5_TRADES: tradesCompletedWeekRow[0]?.count ?? 0,
    WEEKLY_RECYCLE_25_DUPS: recycleWeekRow[0]?.total ?? 0,
  };
  const claimedSet = new Set(claimedRows.map((r) => `${r.missionDate}:${r.missionCode}`));

  const missions: DailyMissionDto[] = activeDefs.map((def) => {
    const progress = Math.min(def.target, progressByCode[def.code] ?? 0);
    const periodKey = def.cadence === "WEEKLY" ? weekKey : dateKey;
    return {
      code: def.code,
      cadence: def.cadence,
      title: def.title,
      description: def.description,
      progress,
      target: def.target,
      rewardLabel: def.rewardLabel,
      rewardGutocoins: def.rewardGutocoins,
      rewardPackCode: def.rewardPackCode,
      completed: progress >= def.target,
      claimed: claimedSet.has(`${periodKey}:${def.code}`),
    };
  });

  const completedCount = missions.filter((m) => m.completed).length;
  const allMissionsBonus: AllMissionsBonusDto = {
    ...ALL_MISSIONS_BONUS_DEF,
    progress: completedCount,
    target: missions.length,
    completed: completedCount >= missions.length,
    claimed: claimedSet.has(`${weekKey}:${ALL_MISSIONS_BONUS_DEF.code}`),
  };

  return { dateKey, weekKey, missions, allMissionsBonus };
}
