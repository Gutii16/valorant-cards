import Link from "next/link";
import { sql } from "drizzle-orm";
import { Layers, PackageOpen, Sparkles, Tv } from "lucide-react";
import { TacticalCardPreview } from "@/components/cards/tactical-card-preview";
import { HostingSupportCard } from "@/components/shared/social-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel } from "@/components/ui/tactical-panel";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { getCreatorCommunityConfig } from "@/lib/site-config";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";
import type { LeaderboardEntryDto } from "@/modules/leaderboard/domain/types";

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
    code: "VAL-PC-031",
    name: "VERSUS // Phoenix + Jett",
    category: "Tarjetas",
    rarity: "legendary" as const,
    imageUrl:
      "https://media.valorant-api.com/playercards/3432dc3d-47da-4675-67ae-53adb1fdad5e/largeart.png",
    fullBleed: true,
  },
  {
    code: "VAL-SKN-003",
    name: "Vandal Kuronami",
    category: "Skins",
    rarity: "epic" as const,
    imageUrl:
      "https://media.valorant-api.com/weaponskinchromas/3637a0be-4785-8841-9893-1198325185f2/fullrender.png",
    fullBleed: false,
  },
  {
    code: "VAL-SPR-031",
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

async function loadCommunityStats(): Promise<LiveCommunityStats> {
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
      activeCardsCount: 164,
      tradesCompletedCount: 0,
      topCollectors: [],
    };
  }
}

export default async function HomePage() {
  const [community, creatorConfig] = await Promise.all([
    loadCommunityStats(),
    getCreatorCommunityConfig(),
  ]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Compact Hero focused on content & instant actions */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-graphite-900 via-graphite-950 to-obsidian p-6 sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-crimson-600/20 blur-3xl" />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="crimson">
                <Sparkles className="h-3 w-3" />
                Comunidad {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}
              </Badge>
              <Badge variant="default">Usa !pack en Twitch</Badge>
            </div>

            <h1 className="font-display text-4xl font-black uppercase tracking-tight text-white sm:text-5xl">
              Colecciona el Arsenal.{" "}
              <span className="bg-gradient-to-r from-crimson-500 to-crimson-300 bg-clip-text text-transparent">
                Completa el Álbum.
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Abre sobres con <strong className="text-crimson-300">!pack</strong> en el directo de{" "}
              <strong className="text-white">@gutaardo16_</strong> o desde la web, reúne agentes,
              tarjetas, sprays, skins y rangos de VALORANT e intercambia duplicados.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/login">
                  <Tv className="h-4 w-4" />
                  Entrar con Twitch
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/packs">
                  <PackageOpen className="h-4 w-4" />
                  Abrir Sobres
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link href="/collection">
                  <Layers className="h-4 w-4" />
                  Ver Colecciones
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-5">
            {SHOWCASE_CARDS.slice(0, 2).map((card) => (
              <TacticalCardPreview key={card.code} {...card} />
            ))}
          </div>
        </div>
      </section>

      {/* Compact Live Stats Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Cartas Activas", value: community.activeCardsCount.toLocaleString("es-ES") },
          { label: "Coleccionistas", value: community.collectorsCount.toLocaleString("es-ES") },
          { label: "Sobres Abiertos", value: community.packsOpenedCount.toLocaleString("es-ES") },
          { label: "Intercambios", value: community.tradesCompletedCount.toLocaleString("es-ES") },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/10 bg-graphite-900/75 px-4 py-3.5"
          >
            <p className="font-mono text-2xl font-bold text-white">{stat.value}</p>
            <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {stat.label}
            </p>
          </div>
        ))}
      </section>

      {/* Featured VALORANT Cards Strip */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-crimson-400">
              Catálogo Oficial V26
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white">
              Cartas Destacadas de VALORANT
            </h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/album">Abrir mi Álbum →</Link>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {SHOWCASE_CARDS.map((card) => (
            <TacticalCardPreview key={card.code} {...card} />
          ))}
        </div>
      </section>

      {/* Compact Top 5 Leaderboard when collectors exist */}
      {community.topCollectors.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Top Coleccionistas GutaCrew
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/leaderboard">Ver Ranking →</Link>
            </Button>
          </div>
          <TacticalPanel>
            <div className="divide-y divide-white/8">
              {community.topCollectors.map((entry) => (
                <Link
                  key={entry.userId}
                  href={`/profile/${entry.username}`}
                  className="flex items-center justify-between px-5 py-3 transition-colors hover:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-sm font-bold text-crimson-400">
                      #{entry.rank}
                    </span>
                    <span className="font-semibold text-white">{entry.displayName}</span>
                    <span className="font-mono text-xs text-slate-500">N{entry.level}</span>
                  </div>
                  <span className="font-mono text-sm font-bold text-white">
                    {entry.uniqueCardsCount} únicas ({entry.albumCompletionPct}%)
                  </span>
                </Link>
              ))}
            </div>
          </TacticalPanel>
        </section>
      ) : null}

      {/* Hosting Support (PayPal) & Creator Socials */}
      <HostingSupportCard config={creatorConfig} />
    </div>
  );
}
