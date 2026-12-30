import Link from "next/link";
import { unstable_cache } from "next/cache";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import {
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Clock,
  Crown,
  Flame,
  Gift,
  Layers,
  PackageOpen,
  Recycle,
  Shield,
  Sparkles,
  Trophy,
  Tv,
  Users,
} from "lucide-react";
import { getOverlaySettings } from "@/app/api/v1/overlay/events/route";
import { TacticalCardPreview } from "@/components/cards/tactical-card-preview";
import { HomeFeaturedCardsClient } from "@/components/home/home-featured-cards-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel } from "@/components/ui/tactical-panel";
import { getDb, schema } from "@/lib/db/client";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import type { CardCatalogItem } from "@/modules/cards/domain/types";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";
import type { LeaderboardEntryDto } from "@/modules/leaderboard/domain/types";

export const dynamic = "force-dynamic";

async function getRandomFeaturedCards(): Promise<CardCatalogItem[]> {
  try {
    const db = getDb();
    const rows = await db
      .select({
        card: schema.cards,
        rarity: schema.rarities,
        category: schema.cardCategories,
        collection: schema.collections,
      })
      .from(schema.cards)
      .innerJoin(schema.rarities, eq(schema.cards.rarityId, schema.rarities.id))
      .innerJoin(schema.cardCategories, eq(schema.cards.categoryId, schema.cardCategories.id))
      .innerJoin(schema.collectionCards, eq(schema.collectionCards.cardId, schema.cards.id))
      .innerJoin(schema.collections, eq(schema.collectionCards.collectionId, schema.collections.id))
      .where(
        and(
          eq(schema.cards.isActive, true),
          isNull(schema.cards.deletedAt),
          inArray(schema.rarities.code, ["LEGENDARY", "EPIC"]),
          sql`${schema.cards.frontImageUrl} IS NOT NULL AND ${schema.cards.frontImageUrl} != ''`,
        ),
      )
      .orderBy(sql`RANDOM()`)
      .limit(6);

    return rows.map((row) => ({
      id: row.card.id,
      code: row.card.code,
      name: row.card.name,
      description: row.card.description,
      subcategory: row.card.subcategory,
      frontImageUrl: row.card.frontImageUrl,
      backImageUrl: row.card.backImageUrl,
      season: row.card.season,
      isActive: row.card.isActive,
      publishedAt: row.card.publishedAt
        ? row.card.publishedAt.toISOString()
        : new Date().toISOString(),
      countsForMainAlbum: row.card.countsForMainAlbum,
      metadata: (row.card.metadata as Record<string, unknown> | null) ?? {},
      rarity: {
        id: row.rarity.id,
        code: row.rarity.code as CardCatalogItem["rarity"]["code"],
        name: row.rarity.name,
        rankOrder: row.rarity.rankOrder,
        colorHex: row.rarity.colorHex,
        effectStyle: row.rarity.effectStyle,
      },
      category: {
        id: row.category.id,
        code: row.category.code as CardCatalogItem["category"]["code"],
        name: row.category.name,
        icon: row.category.icon,
      },
      collection: {
        id: row.collection.id,
        slug: row.collection.slug,
        name: row.collection.name,
      },
    }));
  } catch {
    return [];
  }
}

const SHOWCASE_CARDS = [
  {
    code: "VAL-AGT-013",
    name: "Jett",
    category: "Agentes",
    rarity: "legendary" as const,
    imageUrl:
      "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
    fullBleed: false,
  },
  {
    code: "VAL-PC-001",
    name: "VERSUS // Phoenix + Jett",
    category: "Tarjetas",
    rarity: "legendary" as const,
    imageUrl:
      "https://media.valorant-api.com/playercards/3432dc3d-47da-4675-67ae-53adb1fdad5e/largeart.png",
    fullBleed: true,
  },
  {
    code: "VAL-SKN-084",
    name: "Kuronami no Yaiba",
    category: "Skins",
    rarity: "epic" as const,
    imageUrl:
      "https://media.valorant-api.com/weaponskinchromas/31a9b6a5-4c0b-f7bc-f2a6-a8b5eeffb898/fullrender.png",
    fullBleed: false,
  },
  {
    code: "VAL-SPR-011",
    name: "¡Revíveme, Jett!",
    category: "Grafitis",
    rarity: "rare" as const,
    imageUrl:
      "https://media.valorant-api.com/sprays/0acc3505-4e1a-7d1f-2340-90b199ab81f4/fulltransparenticon.png",
    fullBleed: false,
  },
] as const;

interface LiveCommunityStats {
  connected: boolean;
  collectorsCount: number;
  packsOpenedCount: number;
  activeCardsCount: number;
  tradesCompletedCount: number;
  topCollectors: LeaderboardEntryDto[];
}

interface LiveCommunityGoal {
  enabled: boolean;
  current: number;
  target: number;
  completed: boolean;
  rewardLabel: string;
}

const loadCommunityStats = unstable_cache(
  async (): Promise<LiveCommunityStats> => {
    try {
      const db = getDb();
      const [usersCount, packsCount, cardsCount, tradesCount, leaderboard] = await Promise.all([
        db.select({ count: sql<number>`COUNT(*)::int` }).from(schema.users),
        db.select({ count: sql<number>`COUNT(*)::int` }).from(schema.packOpenings),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(schema.cards)
          .where(sql`${schema.cards.isActive} = TRUE AND ${schema.cards.deletedAt} IS NULL`),
        db
          .select({ count: sql<number>`COUNT(*)::int` })
          .from(schema.trades)
          .where(sql`${schema.trades.status} = 'ACCEPTED'`),
        getLeaderboardService({ metric: "unique_cards", page: 1, pageSize: 5 }),
      ]);

      return {
        connected: true,
        collectorsCount: usersCount[0]?.count ?? 0,
        packsOpenedCount: packsCount[0]?.count ?? 0,
        activeCardsCount: cardsCount[0]?.count ?? 0,
        tradesCompletedCount: tradesCount[0]?.count ?? 0,
        topCollectors: leaderboard.entries,
      };
    } catch {
      return {
        connected: false,
        collectorsCount: 0,
        packsOpenedCount: 0,
        activeCardsCount: 0,
        tradesCompletedCount: 0,
        topCollectors: [],
      };
    }
  },
  ["home-community-stats-v1"],
  { revalidate: 60 },
);

const loadCommunityGoal = unstable_cache(
  async (): Promise<LiveCommunityGoal | null> => {
    try {
      const { config } = await getOverlaySettings();
      if (!config.enabled || !config.goalEnabled) {
        return null;
      }
      const todayKey = new Date().toISOString().slice(0, 10);
      const startOfDay = new Date(`${todayKey}T00:00:00.000Z`);
      const sinceDate = config.goalResetAt ? new Date(config.goalResetAt) : startOfDay;
      const db = getDb();
      const rows = await db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.packOpenings)
        .where(gte(schema.packOpenings.openedAt, sinceDate));
      const current = rows[0]?.count ?? 0;
      return {
        enabled: true,
        current,
        target: config.goalTarget,
        completed: current >= config.goalTarget,
        rewardLabel: config.goalReward,
      };
    } catch {
      return null;
    }
  },
  ["home-community-goal-v1"],
  { revalidate: 15 },
);

export default async function HomePage() {
  const [community, communityGoal, auth] = await Promise.all([
    loadCommunityStats(),
    loadCommunityGoal(),
    getCurrentAuthContext().catch(() => null),
  ]);

  const isSignedIn = Boolean(auth && !auth.user.isBanned);

  let userTradesCount = 0;
  if (isSignedIn && auth) {
    try {
      const db = getDb();
      const rows = await db
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(schema.trades)
        .where(
          sql`(${schema.trades.initiatorUserId} = ${auth.user.id}::uuid OR ${schema.trades.recipientUserId} = ${auth.user.id}::uuid) AND ${schema.trades.status} IN ('PENDING', 'ACCEPTED')`,
        );
      userTradesCount = rows[0]?.count ?? 0;
    } catch {
      userTradesCount = 0;
    }
  }
  const userCompletionPct = auth ? (auth.stats.albumCompletionBps / 100).toFixed(1) : "0.0";
  const allFeaturedCards = await getRandomFeaturedCards();
  const heroCards = allFeaturedCards.slice(0, 2);
  const featuredCards = allFeaturedCards.slice(2, 6);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Tactical Hero — Informative & Session-Aware */}
      <section className="hud-frame relative overflow-hidden rounded-2xl border border-white/12 bg-gradient-to-br from-graphite-900/95 via-graphite-950 to-obsidian p-6 shadow-[0_24px_80px_rgba(0,0,0,0.6)] sm:p-10">
        <div className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-crimson-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-purple-600/10 blur-3xl" />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="crimson">
                <Sparkles className="h-3 w-3" />
                GUTACREW CARDS · TACTICAL FAN COLLECTION
              </Badge>
              <Badge variant="default">Creado por @gutaardo16_</Badge>
              {isSignedIn && auth ? (
                <Badge variant="uncommon">
                  Sesión activa · {auth.user.displayName} (N{auth.user.level})
                </Badge>
              ) : (
                <Badge variant="default">!pack gratis cada 10 min</Badge>
              )}
            </div>

            <h1 className="font-display text-4xl font-black uppercase tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.05]">
              Álbum Digital de{" "}
              <span className="bg-gradient-to-r from-crimson-500 via-crimson-400 to-amber-300 bg-clip-text text-transparent">
                GutaCrew
              </span>{" "}
              Cards
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Colecciona <strong className="text-white">{community.activeCardsCount} cartas</strong>{" "}
              (agentes, armas, skins, mapas, tarjetas, grafitis, amuletos y rangos) en la comunidad
              de <strong className="text-white">@gutaardo16_</strong>. Al entrar recibes{" "}
              <strong className="text-emerald-300">500 GutoCredits + 1 pack gratis</strong> y puedes
              reclamar un pack de 5 cartas cada 10 minutos en la web o con{" "}
              <strong className="text-crimson-300">!pack</strong> en Twitch.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              {isSignedIn ? (
                <>
                  <Button asChild size="lg">
                    <Link href="/album">
                      <BookOpen className="h-4 w-4" />
                      Ir a mi Álbum
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="secondary">
                    <Link href="/packs">
                      <PackageOpen className="h-4 w-4" />
                      Abrir Packs
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="ghost">
                    <Link href="/inventory">
                      <Shield className="h-4 w-4" />
                      Mi Inventario
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild size="lg">
                    <a href="/api/v1/auth/twitch?next=%2Falbum">
                      <Tv className="h-4 w-4" />
                      Entrar con Twitch
                    </a>
                  </Button>
                  <Button asChild size="lg" variant="secondary">
                    <Link href="/collection">
                      <Layers className="h-4 w-4" />
                      Explorar Colecciones
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="ghost">
                    <Link href="/leaderboard">
                      <Trophy className="h-4 w-4" />
                      Ver Ranking
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            {heroCards.length > 0 ? (
              <HomeFeaturedCardsClient cards={heroCards} columns={2} />
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {SHOWCASE_CARDS.slice(0, 2).map((card) => (
                  <TacticalCardPreview key={card.code} {...card} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Community Pack Goal Banner */}
      {communityGoal ? (() => {
        const pct = Math.min(
          100,
          Math.round((communityGoal.current / Math.max(1, communityGoal.target)) * 100),
        );
        const isDefaultRaffle =
          communityGoal.rewardLabel.trim().toUpperCase() === "2 PACKS IMMORTAL + 1 RADIANTE";
        return (
          <section
            className={`relative overflow-hidden rounded-2xl border bg-gradient-to-r from-obsidian via-graphite-950 to-obsidian p-5 shadow-lg ${
              communityGoal.completed
                ? "border-amber-400/70 shadow-[0_0_40px_rgba(251,191,36,0.2)]"
                : "border-crimson-500/45 shadow-[0_0_32px_rgba(255,46,76,0.14)]"
            }`}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {communityGoal.completed ? (
                      <Crown className="h-4 w-4 text-amber-300" />
                    ) : (
                      <Flame className="h-4 w-4 text-crimson-400" />
                    )}
                    <span className="font-display text-sm font-black uppercase tracking-[0.16em] text-white">
                      {communityGoal.completed
                        ? "¡Meta Comunitaria Cumplida!"
                        : "Meta Comunitaria de Packs"}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-black text-amber-300">
                    {communityGoal.current.toLocaleString("es-ES")} /{" "}
                    {communityGoal.target.toLocaleString("es-ES")}{" "}
                    <span className="text-[11px] font-semibold text-slate-400">
                      PACKS ({pct}%)
                    </span>
                  </span>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-full border border-white/10 bg-graphite-900">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      communityGoal.completed
                        ? "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500"
                        : "bg-gradient-to-r from-crimson-600 via-crimson-500 to-amber-400"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <Gift
                    className={`h-3.5 w-3.5 shrink-0 ${
                      communityGoal.completed ? "text-amber-300" : "text-crimson-400"
                    }`}
                  />
                  <span className="uppercase tracking-wider text-slate-400">
                    {communityGoal.completed ? "Se sortean:" : "Si llegamos se sortean:"}
                  </span>
                  {isDefaultRaffle ? (
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 font-display text-[11px] font-black uppercase tracking-wide text-rose-200">
                        2× Immortal
                      </span>
                      <span className="text-slate-500">+</span>
                      <span className="rounded-md border border-amber-400/60 bg-amber-400/20 px-2 py-0.5 font-display text-[11px] font-black uppercase tracking-wide text-amber-200">
                        1× Radiante
                      </span>
                    </div>
                  ) : (
                    <span className="font-display font-bold uppercase tracking-wide text-white">
                      {communityGoal.rewardLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="shrink-0">
                <Button asChild size="sm" variant="primary">
                  <Link href="/packs">
                    <PackageOpen className="h-4 w-4" />
                    Abrir pack y sumar
                  </Link>
                </Button>
              </div>
            </div>
          </section>
        );
      })() : null}

      {/* Live Community & Personal Telemetry Strip (Clickable Navigation Cards) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            href: isSignedIn ? "/album" : "/collection",
            label: "Cartas Activas",
            value:
              isSignedIn && auth
                ? `${auth.stats.uniqueCardsCount.toLocaleString("es-ES")} / ${community.activeCardsCount.toLocaleString("es-ES")}`
                : community.activeCardsCount.toLocaleString("es-ES"),
            sublabel:
              isSignedIn && auth
                ? `Tu álbum (${userCompletionPct}%) · Abrir álbum`
                : "Ver catálogo y colecciones",
            icon: Layers,
            accent: "text-crimson-400",
          },
          {
            href: "/leaderboard",
            label: "Coleccionistas",
            value: community.collectorsCount.toLocaleString("es-ES"),
            sublabel:
              isSignedIn && auth
                ? `Tu nivel: N${auth.user.level} · Ver ranking`
                : "Explorar el ranking",
            icon: Users,
            accent: "text-sky-400",
          },
          {
            href: "/packs",
            label: "Packs Abiertos",
            value:
              isSignedIn && auth
                ? auth.stats.packsOpenedCount.toLocaleString("es-ES")
                : community.packsOpenedCount.toLocaleString("es-ES"),
            sublabel:
              isSignedIn && auth
                ? `Abiertos por ti (${community.packsOpenedCount.toLocaleString("es-ES")} global) · Abrir`
                : "Abrir packs y lotes",
            icon: PackageOpen,
            accent: "text-purple-400",
          },
          {
            href: "/trades",
            label: "Intercambios",
            value:
              isSignedIn && auth
                ? userTradesCount.toLocaleString("es-ES")
                : community.tradesCompletedCount.toLocaleString("es-ES"),
            sublabel:
              isSignedIn && auth
                ? `Tuyos activos/aceptados (${community.tradesCompletedCount.toLocaleString("es-ES")} global)`
                : "Ir a intercambios",
            icon: ArrowLeftRight,
            accent: "text-emerald-400",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-graphite-900/80 px-4 py-4 transition-all hover:-translate-y-0.5 hover:border-crimson-500/45 hover:bg-graphite-900"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xl font-bold text-white sm:text-2xl">{stat.value}</p>
                <Icon className={`h-4 w-4 shrink-0 ${stat.accent}`} />
              </div>
              <div className="mt-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  {stat.label}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400 transition-colors group-hover:text-crimson-300">
                  <span className="truncate">{stat.sublabel}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Grand Prize — Complete 100% Album Challenge */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/[0.12] via-crimson-600/[0.1] to-graphite-950 p-6 shadow-[0_0_40px_rgba(251,191,36,0.12)] sm:p-7">
        <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/50 bg-amber-500/15 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.28)]">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="legendary">
                  <Crown className="h-3 w-3" />
                  Desafío Colección 100%
                </Badge>
                <Badge variant="default">Se publicará pronto</Badge>
              </div>
              <h2 className="mt-1.5 font-display text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
                Premio Especial por Completar Todas las Cartas
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                ¿Conseguirás reunir las{" "}
                <strong className="text-white">
                  {community.activeCardsCount.toLocaleString("es-ES")} cartas
                </strong>{" "}
                de la colección? Quienes completen el álbum al{" "}
                <strong className="text-amber-300">100%</strong> optarán a un{" "}
                <strong className="text-white">premio especial exclusivo de @gutaardo16_</strong>{" "}
                que se anunciará muy pronto en directo.
              </p>
              {isSignedIn && auth ? (
                <div className="mt-3 max-w-md">
                  <div className="flex items-center justify-between font-mono text-[11px] text-amber-200">
                    <span>
                      Tu progreso: {auth.stats.uniqueCardsCount.toLocaleString("es-ES")} /{" "}
                      {community.activeCardsCount.toLocaleString("es-ES")} cartas
                    </span>
                    <span>{userCompletionPct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-crimson-500"
                      style={{
                        width: `${Math.min(100, Math.max(1, Number(userCompletionPct)))}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild size="md" variant="primary">
              <Link href={isSignedIn ? "/packs" : "/collection"}>
                <Sparkles className="h-4 w-4" />
                {isSignedIn ? "Seguir coleccionando" : "Ver todas las cartas"}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How It Works — 3 Clear Steps */}
      <section className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-crimson-400">
            Guía Rápida
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white">
            Cómo funciona GUTACREW CARDS
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Conecta con Twitch",
              icon: Tv,
              accent: "border-purple-500/30 text-purple-300",
              desc: "Inicia sesión en 1 clic con tu Twitch ID y recibe al instante 500 GutoCredits + 1 Pack Normal Gratis para estrenar tu álbum.",
            },
            {
              step: "02",
              title: "Pack Gratis cada 10 min",
              icon: Clock,
              accent: "border-emerald-500/30 text-emerald-300",
              desc: "Abre un pack de 5 cartas gratis cada 10 minutos desde la web o usando !pack en el chat de @gutaardo16_. ¡Con protección Pity de hasta el 70% para Legendaria al pack 15!",
            },
            {
              step: "03",
              title: "Duplicadas, Monedas e Intercambios",
              icon: Recycle,
              accent: "border-amber-500/30 text-amber-300",
              desc: "En los packs también pueden salir cartas duplicadas (no todas serán nuevas, para que completar el álbum sea un reto más largo). Vende tus repetidas por GutoCredits para comprar packs mejores o intercámbialas con la GutaCrew.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative overflow-hidden rounded-xl border border-white/10 bg-graphite-900/75 p-5 transition-colors hover:border-white/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border bg-obsidian/80 ${item.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-xs font-bold tracking-[0.2em] text-slate-600">
                    PASO {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold uppercase tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured VALORANT Cards Strip */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-crimson-400">
              Catálogo Oficial · 10 Colecciones
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white">
              Cartas Destacadas de la Colección
            </h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href={isSignedIn ? "/album" : "/collection"}>
              {isSignedIn ? "Abrir mi Álbum →" : "Ver las 8 Colecciones →"}
            </Link>
          </Button>
        </div>

        {featuredCards.length > 0 ? (
          <HomeFeaturedCardsClient cards={featuredCards} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {SHOWCASE_CARDS.map((card) => (
              <TacticalCardPreview key={card.code} {...card} />
            ))}
          </div>
        )}
      </section>

      {/* Rarity Probabilities & Twitch Rewards Strip */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-graphite-900/80 p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-crimson-400">
                Rarezas y Agrupaciones
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold uppercase tracking-wide text-white">
                Probabilidades por Rareza y Protección Pity
              </h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/packs">Ver packs →</Link>
            </Button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            En packs básicos aplican las probabilidades base; los packs Especiales, Legendarios y{" "}
            <strong className="text-amber-300">Radiante Supremo (20% Legendaria)</strong> disparan
            tus opciones. Además, tras 10 packs sin Legendaria sube +5%/sobre y en el 15º alcanzas{" "}
            <strong className="text-amber-300">70% de probabilidad de Legendaria</strong>.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { name: "Común", pct: "50%", bar: "bg-slate-400", border: "border-slate-500/35" },
              { name: "Poco Común", pct: "25%", bar: "bg-emerald-400", border: "border-emerald-500/40" },
              { name: "Rara", pct: "15%", bar: "bg-sky-400", border: "border-sky-500/40" },
              { name: "Épica", pct: "8%", bar: "bg-purple-400", border: "border-purple-500/45" },
              { name: "Legendaria", pct: "2%", bar: "bg-crimson-500", border: "border-crimson-500/70" },
            ].map((r) => (
              <div
                key={r.name}
                className={`rounded-lg border bg-obsidian/80 px-3 py-2.5 text-center ${r.border}`}
              >
                <p className="font-mono text-lg font-bold text-white">{r.pct}</p>
                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  {r.name}
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${r.bar}`} style={{ width: r.pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-purple-500/30 bg-gradient-to-b from-purple-950/20 to-graphite-900/85 p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-purple-300" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-purple-300">
              Comunidad Twitch · @gutaardo16_
            </p>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold uppercase tracking-wide text-white">
            Comandos y Recompensas del Chat
          </h2>
          <ul className="mt-3 space-y-2.5 text-xs text-slate-300">
            <li className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span>Pack de bienvenida</span>
              <strong className="shrink-0 text-emerald-300">500 GC + 1 pack</strong>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span>
                <code className="rounded bg-white/8 px-1.5 py-0.5 text-crimson-300">!pack</code>{" "}
                cada 10 min
              </span>
              <strong className="shrink-0 text-white">1 pack (5 cartas)</strong>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span>Ver el directo de @gutaardo16_</span>
              <strong className="shrink-0 text-amber-300">+25 GC cada 30 min</strong>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span>Agradecimiento por apoyo en Twitch (Sub)</span>
              <strong className="shrink-0 text-purple-300">1 Sobre gratis a elegir</strong>
            </li>
            <li className="flex items-center justify-between gap-2 border-b border-white/8 pb-2">
              <span>Detalle por apoyo en directo (5 Subs / 500 Bits)</span>
              <strong className="shrink-0 text-sky-300">2 Packs gratis a elegir</strong>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>Consultar progreso y ranking</span>
              <strong className="shrink-0 font-mono text-slate-200">!vc album · !vc top</strong>
            </li>
          </ul>
        </div>
      </section>

      {/* Top 3 Monthly Podium */}
      {community.topCollectors.length >= 3 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
                Podio de Temporada
              </p>
              <h2 className="mt-0.5 font-display text-xl font-bold uppercase tracking-wide text-white">
                Top 3 Coleccionistas del Mes
              </h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/leaderboard">Ver Ranking Completo →</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {community.topCollectors.slice(0, 3).map((entry) => {
              const podiumStyle =
                entry.rank === 1
                  ? {
                      card: "border-amber-400/50 bg-gradient-to-b from-amber-500/10 to-graphite-900/90 hover:border-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.14)]",
                      badge: "border-amber-400/60 bg-amber-500/15 text-amber-300",
                      label: "#1 👑 LÍDER (Sin Vida Social)",
                    }
                  : entry.rank === 2
                    ? {
                        card: "border-slate-300/45 bg-gradient-to-b from-slate-300/10 to-graphite-900/90 hover:border-slate-200 shadow-[0_0_20px_rgba(203,213,225,0.1)]",
                        badge: "border-slate-300/55 bg-slate-300/15 text-slate-200",
                        label: "#2 🥈 PODIO (Casi, pero no)",
                      }
                    : {
                        card: "border-orange-400/45 bg-gradient-to-b from-orange-500/10 to-graphite-900/90 hover:border-orange-300 shadow-[0_0_20px_rgba(251,146,60,0.1)]",
                        badge: "border-orange-400/55 bg-orange-500/15 text-orange-300",
                        label: "#3 🥉 PODIO (Por los Pelos)",
                      };

              return (
                <Link
                  key={`podium-${entry.userId}`}
                  href={`/profile/${entry.username}`}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-5 text-center transition-transform hover:-translate-y-1 ${podiumStyle.card}`}
                >
                  <span
                    className={`rounded-full border px-3 py-0.5 font-mono text-xs font-black ${podiumStyle.badge}`}
                  >
                    {podiumStyle.label}
                  </span>
                  <p className="font-display text-lg font-black uppercase text-white">
                    {entry.displayName}
                  </p>
                  <p className="font-mono text-xs text-slate-300">
                    {entry.uniqueCardsCount} cartas únicas · {entry.albumCompletionPct}% álbum
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
