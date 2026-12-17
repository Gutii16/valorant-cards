import Link from "next/link";
import { sql } from "drizzle-orm";
import {
  ArrowLeftRight,
  BookOpen,
  Layers,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  Trophy,
  Tv,
} from "lucide-react";
import { TacticalCardPreview } from "@/components/cards/tactical-card-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { getDb, schema } from "@/lib/db/client";
import { publicEnv } from "@/lib/env";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";
import type { LeaderboardEntryDto } from "@/modules/leaderboard/domain/types";

const FEATURE_PILLARS = [
  {
    icon: PackageOpen,
    title: "Sobres Criptográficos",
    description:
      "Aperturas 100% server-side con RNG criptográficamente seguro, transacciones atómicas y revelado animado carta a carta.",
  },
  {
    icon: BookOpen,
    title: "Álbum Interactivo",
    description:
      "Explora 9 categorías coleccionables, rastrea progreso por temporada, descubre siluetas bloqueadas y controla duplicados.",
  },
  {
    icon: ArrowLeftRight,
    title: "Intercambios P2P",
    description:
      "Propón intercambios entre miembros de GutaCrew con bloqueo de seguridad (escrow) y ejecución atómica antifraude.",
  },
  {
    icon: Trophy,
    title: "Rankings y Logros",
    description:
      "Compite en 5 clasificaciones comunitarias, desbloquea logros progresivos y participa en eventos temporales.",
  },
] as const;

const RARITY_TIERS = [
  { name: "Común", code: "COMMON", rate: "50%", variant: "common" as const },
  { name: "Poco Común", code: "UNCOMMON", rate: "25%", variant: "uncommon" as const },
  { name: "Rara", code: "RARE", rate: "15%", variant: "rare" as const },
  { name: "Épica", code: "EPIC", rate: "8%", variant: "epic" as const },
  { name: "Legendaria", code: "LEGENDARY", rate: "2%", variant: "legendary" as const },
] as const;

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
      activeCardsCount: 27,
      tradesCompletedCount: 0,
      topCollectors: [],
    };
  }
}

export default async function HomePage() {
  const community = await loadCommunityStats();

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-16 px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-graphite-900 via-graphite-950 to-obsidian p-6 sm:p-10 lg:p-14">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-crimson-600/20 blur-3xl" />

        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="crimson">
                <Sparkles className="h-3 w-3" />
                Comunidad {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}
              </Badge>
              <Badge variant="default">Temporada 01 // Protocolo Génesis</Badge>
            </div>

            <h1 className="font-display text-4xl font-black uppercase tracking-tight text-white sm:text-5xl lg:text-6xl">
              Colecciona el Arsenal.{" "}
              <span className="bg-gradient-to-r from-crimson-500 to-crimson-300 bg-clip-text text-transparent">
                Completa el Álbum.
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {publicEnv.NEXT_PUBLIC_APP_NAME} es la plataforma digital de cartas coleccionables de{" "}
              <strong className="text-white">{publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}</strong>{" "}
              integrada con Twitch. Gana <strong className="text-crimson-300">Gutocoins</strong>,
              abre sobres tácticos con efectos holográficos, intercambia duplicados y lidera el
              ranking comunitario.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild size="lg">
                <Link href="/login">
                  <Tv className="h-4 w-4" />
                  Conectar con Twitch
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/collection">
                  <Layers className="h-4 w-4" />
                  Explorar Colecciones
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-crimson-400" />
                Probabilidades auditables en servidor
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-crimson-400" />
                Sin dinero real ni apuestas
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-5">
            {SHOWCASE_CARDS.slice(0, 2).map((card) => (
              <TacticalCardPreview key={card.code} {...card} />
            ))}
          </div>
        </div>
      </section>

      {/* Community Stats & Rarity Table */}
      <section className="grid gap-6 lg:grid-cols-12">
        <TacticalPanel className="lg:col-span-7">
          <TacticalPanelContent className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold uppercase tracking-[0.14em] text-white">
                Sistema de Rarezas Configurable
              </h2>
              <Badge variant="default">Total 100%</Badge>
            </div>
            <p className="text-sm text-slate-400">
              Cada apertura se resuelve en el servidor con un generador criptográfico auditable y
              pesos exactos en puntos básicos.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {RARITY_TIERS.map((tier) => (
                <div
                  key={tier.code}
                  className="flex flex-col items-start gap-2 rounded-md border border-white/10 bg-obsidian/70 p-3"
                >
                  <Badge variant={tier.variant}>{tier.name}</Badge>
                  <span className="font-mono text-xl font-bold text-white">{tier.rate}</span>
                </div>
              ))}
            </div>
          </TacticalPanelContent>
        </TacticalPanel>

        <TacticalPanel className="lg:col-span-5">
          <TacticalPanelContent className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold uppercase tracking-[0.14em] text-white">
                Estadísticas Comunitarias
              </h2>
              <Badge variant={community.connected ? "uncommon" : "default"}>
                {community.connected ? "En Vivo" : "Catálogo Base"}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Coleccionistas", value: community.collectorsCount.toLocaleString("es-ES") },
                { label: "Sobres Abiertos", value: community.packsOpenedCount.toLocaleString("es-ES") },
                { label: "Cartas Activas", value: community.activeCardsCount.toLocaleString("es-ES") },
                {
                  label: "Intercambios",
                  value: community.tradesCompletedCount.toLocaleString("es-ES"),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-md border border-white/8 bg-obsidian/60 p-3.5"
                >
                  <p className="font-mono text-2xl font-bold text-white">{stat.value}</p>
                  <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </TacticalPanelContent>
        </TacticalPanel>
      </section>

      {/* Live Top 5 Leaderboard Preview when collectors exist */}
      {community.topCollectors.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-crimson-400">
                Ranking en Directo
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white">
                Top Coleccionistas GutaCrew
              </h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/leaderboard">Ver Ranking Completo →</Link>
            </Button>
          </div>
          <TacticalPanel>
            <div className="divide-y divide-white/8">
              {community.topCollectors.map((entry) => (
                <div key={entry.userId} className="flex items-center justify-between px-5 py-3">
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
                </div>
              ))}
            </div>
          </TacticalPanel>
        </section>
      ) : null}

      {/* Visual Card Preview Strip */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-crimson-400">
              Identidad Visual Original
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white">
              Cartas Destacadas de VALORANT (Edición V26)
            </h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/album">Abrir Álbum →</Link>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {SHOWCASE_CARDS.map((card) => (
            <TacticalCardPreview key={card.code} {...card} />
          ))}
        </div>
      </section>

      {/* Architecture & Gameplay Pillars */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURE_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <TacticalPanel key={pillar.title}>
              <TacticalPanelContent className="flex flex-col gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-crimson-500/30 bg-crimson-500/10 text-crimson-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-400">{pillar.description}</p>
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </section>
    </div>
  );
}
