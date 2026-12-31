import Link from "next/link";
import { Award, Crown, Database, Layers, Percent, Sparkles, Trophy } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { CommunityRoleBadge } from "@/components/users/community-badge";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import { getLeaderboardService } from "@/modules/leaderboard/application/leaderboard.service";
import {
  LEADERBOARD_METRICS,
  type LeaderboardEntryDto,
  type LeaderboardMetric,
} from "@/modules/leaderboard/domain/types";
import { syncMissingTwitchAvatars } from "@/modules/twitch/application/watch-time.service";

const METRIC_META: Record<
  LeaderboardMetric,
  {
    label: string;
    shortLabel: string;
    icon: typeof Trophy;
    formatValue: (entry: LeaderboardEntryDto) => string;
  }
> = {
  unique_cards: {
    label: "Cartas Únicas",
    shortLabel: "Únicas",
    icon: Sparkles,
    formatValue: (e) => `${e.uniqueCardsCount} cartas`,
  },
  completion_pct: {
    label: "% Colección",
    shortLabel: "Álbum %",
    icon: Percent,
    formatValue: (e) => `${e.albumCompletionPct}%`,
  },
  legendaries: {
    label: "Legendarias",
    shortLabel: "Legendarias",
    icon: Crown,
    formatValue: (e) => `${e.legendaryCardsCount} leg.`,
  },
  completed_collections: {
    label: "Colecciones 100%",
    shortLabel: "Completadas",
    icon: Layers,
    formatValue: (e) => `${e.completedCollectionsCount} col.`,
  },
  level: {
    label: "Nivel",
    shortLabel: "Nivel",
    icon: Award,
    formatValue: (e) => `Nivel ${e.level}`,
  },
};

type LeaderboardLoadResult =
  | { status: "ok"; metric: LeaderboardMetric; entries: LeaderboardEntryDto[] }
  | { status: "unavailable"; metric: LeaderboardMetric };

async function loadLeaderboard(rawMetric?: string): Promise<LeaderboardLoadResult> {
  const safeMetric: LeaderboardMetric = LEADERBOARD_METRICS.includes(
    rawMetric as LeaderboardMetric,
  )
    ? (rawMetric as LeaderboardMetric)
    : "unique_cards";

  try {
    const res = await getLeaderboardService({ metric: safeMetric, page: 1, pageSize: 25 });
    const missingAny = res.entries.some((e) => !e.avatarUrl);
    if (missingAny) {
      const synced = await syncMissingTwitchAvatars(
        res.entries.map((e) => ({
          userId: e.userId,
          username: e.username,
          avatarUrl: e.avatarUrl,
        })),
      );
      if (synced.size > 0) {
        for (const entry of res.entries) {
          const freshAvatar = synced.get(entry.userId);
          if (freshAvatar) entry.avatarUrl = freshAvatar;
        }
      }
    }
    return { status: "ok", metric: res.metric, entries: res.entries };
  } catch {
    return { status: "unavailable", metric: safeMetric };
  }
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ metric?: string }>;
}) {
  const sp = await searchParams;
  const result = await loadLeaderboard(sp.metric);
  const currentMeta = METRIC_META[result.metric];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6">
        <div>
          <Badge variant="crimson">
            <Trophy className="h-3 w-3" />
            Clasificaciones GutaCrew
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
            Rankings de Coleccionistas
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Compite en las 5 categorías oficiales del archivo coleccionable.
          </p>
        </div>

        {/* 5 Metric Switcher Pills */}
        <div className="flex flex-wrap gap-2">
          {LEADERBOARD_METRICS.map((m) => {
            const meta = METRIC_META[m];
            const Icon = meta.icon;
            const active = m === result.metric;
            return (
              <Link
                key={m}
                href={`/leaderboard?metric=${m}`}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold uppercase tracking-wider transition-colors",
                  active
                    ? "border-crimson-500/65 bg-crimson-500/15 text-crimson-200"
                    : "border-white/10 bg-graphite-900/70 text-slate-400 hover:border-white/25 hover:text-white",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {meta.label}
              </Link>
            );
          })}
        </div>
      </div>

      {result.status === "unavailable" ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Rankings no disponibles sin base de datos"
          description="Conecta PostgreSQL/Supabase y ejecuta las migraciones para ver las clasificaciones comunitarias en tiempo real."
        />
      ) : result.entries.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="Aún no hay coleccionistas en el ranking"
          description="Inicia sesión con Twitch y abre tus primeros packs para liderar el ranking de GutaCrew."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {/* Top 3 Podium */}
          <div className="grid gap-5 md:grid-cols-3">
            {result.entries.slice(0, 3).map((entry) => {
              const rankBorder =
                entry.rank === 1
                  ? "border-amber-400/65 bg-gradient-to-b from-amber-500/15 via-graphite-900 to-graphite-950 hover:border-amber-300 hover:shadow-[0_14px_40px_rgba(251,191,36,0.22)]"
                  : entry.rank === 2
                    ? "border-slate-300/50 bg-gradient-to-b from-slate-300/12 via-graphite-900 to-graphite-950 hover:border-slate-200 hover:shadow-[0_14px_36px_rgba(203,213,225,0.16)]"
                    : "border-orange-500/50 bg-gradient-to-b from-orange-500/12 via-graphite-900 to-graphite-950 hover:border-orange-400 hover:shadow-[0_14px_36px_rgba(249,115,22,0.18)]";

              const avatarRing =
                entry.rank === 1
                  ? "ring-2 ring-amber-400/75 shadow-[0_0_26px_rgba(251,191,36,0.35)] group-hover:ring-amber-300 group-hover:shadow-[0_0_34px_rgba(251,191,36,0.55)]"
                  : entry.rank === 2
                    ? "ring-2 ring-slate-300/65 shadow-[0_0_22px_rgba(203,213,225,0.25)] group-hover:ring-white/90"
                    : "ring-2 ring-orange-400/65 shadow-[0_0_22px_rgba(249,115,22,0.25)] group-hover:ring-orange-300";

              const rankNumberColor =
                entry.rank === 1
                  ? "text-amber-300"
                  : entry.rank === 2
                    ? "text-slate-200"
                    : "text-orange-300";

              const avatarNode = (
                <TwitchAvatar
                  avatarUrl={entry.avatarUrl}
                  displayName={entry.displayName}
                  size={entry.rank === 1 ? "xl" : "lg"}
                  className={cn(
                    "shrink-0 rounded-2xl transition-all duration-300 group-hover:scale-105",
                    avatarRing,
                  )}
                />
              );

              return (
                <TacticalPanel
                  key={entry.userId}
                  className={cn(
                    "group relative overflow-hidden transition-all duration-300 hover:-translate-y-1.5",
                    rankBorder,
                  )}
                >
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(255,46,76,0.12),transparent_60%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <TacticalPanelContent className="relative z-10 flex flex-col gap-4 p-5">
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-display text-2xl font-black",
                          rankNumberColor,
                        )}
                      >
                        {entry.rank === 1 ? <Crown className="h-5 w-5 text-amber-400" /> : null}
                        #{entry.rank}
                      </span>
                      <Badge variant={entry.rank === 1 ? "legendary" : "crimson"}>
                        {currentMeta.formatValue(entry)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4">
                      {entry.isProfilePublic ? (
                        <Link href={`/profile/${entry.username}`} className="shrink-0">
                          {avatarNode}
                        </Link>
                      ) : (
                        avatarNode
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {entry.isProfilePublic ? (
                            <Link
                              href={`/profile/${entry.username}`}
                              className="block truncate font-display text-lg font-bold uppercase text-white transition-colors group-hover:text-crimson-300"
                            >
                              {entry.displayName}
                            </Link>
                          ) : (
                            <p className="truncate font-display text-lg font-bold uppercase text-white">
                              {entry.displayName}
                            </p>
                          )}
                          <CommunityRoleBadge badge={entry.communityBadge} compact />
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-slate-400">
                          Nivel {entry.level} · {entry.albumCompletionPct}% álbum
                        </p>
                        {entry.isProfilePublic ? (
                          <Link
                            href={`/profile/${entry.username}`}
                            className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-crimson-300 opacity-80 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                          >
                            Ver álbum →
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </TacticalPanelContent>
                </TacticalPanel>
              );
            })}
          </div>

          {/* Full Ranking List */}
          <TacticalPanel className="overflow-hidden">
            <div className="divide-y divide-white/8">
              {result.entries.map((entry) => {
                const rowAvatar = (
                  <TwitchAvatar
                    avatarUrl={entry.avatarUrl}
                    displayName={entry.displayName}
                    size="md"
                    className={cn(
                      "h-12 w-12 shrink-0 rounded-xl ring-2 transition-all duration-200 group-hover:scale-110 sm:h-14 sm:w-14",
                      entry.rank === 1
                        ? "ring-amber-400/70 group-hover:ring-amber-300 group-hover:shadow-[0_0_22px_rgba(251,191,36,0.45)]"
                        : entry.rank === 2
                          ? "ring-slate-300/60 group-hover:ring-white/90"
                          : entry.rank === 3
                            ? "ring-orange-400/60 group-hover:ring-orange-300"
                            : "ring-white/15 group-hover:ring-crimson-400/75 group-hover:shadow-[0_0_20px_rgba(255,46,76,0.35)]",
                    )}
                  />
                );

                return (
                  <div
                    key={entry.userId}
                    className="group relative flex flex-wrap items-center justify-between gap-4 border-l-2 border-l-transparent px-5 py-4 transition-all duration-200 hover:border-l-crimson-400 hover:bg-gradient-to-r hover:from-crimson-500/[0.09] hover:via-white/[0.03] hover:to-transparent"
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={cn(
                          "w-9 font-mono text-sm font-black transition-transform duration-200 group-hover:scale-110",
                          entry.rank === 1
                            ? "text-amber-300"
                            : entry.rank === 2
                              ? "text-slate-200"
                              : entry.rank === 3
                                ? "text-orange-300"
                                : "text-slate-400 group-hover:text-white",
                        )}
                      >
                        #{entry.rank}
                      </span>
                      {entry.isProfilePublic ? (
                        <Link href={`/profile/${entry.username}`} className="shrink-0">
                          {rowAvatar}
                        </Link>
                      ) : (
                        rowAvatar
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {entry.isProfilePublic ? (
                            <Link
                              href={`/profile/${entry.username}`}
                              className="font-display text-base font-bold text-white transition-colors group-hover:text-crimson-200"
                            >
                              {entry.displayName}
                            </Link>
                          ) : (
                            <span className="font-display text-base font-bold text-white">
                              {entry.displayName}
                            </span>
                          )}
                          <CommunityRoleBadge badge={entry.communityBadge} compact />
                        </div>
                        <p className="font-mono text-xs text-slate-400">
                          @{entry.username} · N{entry.level}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="hidden font-mono text-slate-400 transition-colors group-hover:text-slate-200 sm:inline">
                        {entry.uniqueCardsCount} únicas · {entry.legendaryCardsCount} leg. ·{" "}
                        {entry.albumCompletionPct}%
                      </span>
                      <span className="rounded-md bg-crimson-500/15 px-3 py-1.5 font-mono font-bold text-crimson-200 ring-1 ring-crimson-500/35 transition-all duration-200 group-hover:bg-crimson-500/25 group-hover:ring-crimson-400/60">
                        {currentMeta.formatValue(entry)}
                      </span>
                      {entry.isProfilePublic ? (
                        <Link
                          href={`/profile/${entry.username}`}
                          className="rounded-md border border-white/15 bg-graphite-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-all duration-200 hover:border-crimson-400/70 hover:bg-crimson-500/15 hover:text-white group-hover:border-white/25"
                        >
                          Ver álbum →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </TacticalPanel>
        </div>
      )}

      {/* Muro de Pioneros — Tributo a ivooonnne */}
      <TacticalPanel className="relative overflow-hidden border-amber-400/40 bg-gradient-to-r from-amber-950/35 via-graphite-900/95 to-purple-950/30 shadow-[0_0_32px_rgba(245,158,11,0.12)]">
        <div className="pointer-events-none absolute -top-20 -right-20 h-52 w-52 rounded-full bg-amber-400/15 blur-3xl" />
        <TacticalPanelContent className="relative z-10 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300">
                Muro de Pioneros · Memoria GutaCrew
              </p>
              <h2 className="mt-1 font-display text-xl font-black uppercase tracking-wide text-white">
                En honor a ivooonnne
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
                «Aquí nació una leyenda que ayudó a dar vida a este álbum… y se esfumó con el
                viento. Gracias por formar parte del origen de GutaCrew Cards.»
              </p>
            </div>
          </div>

          <a
            href="https://www.twitch.tv/ivooonnne"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-purple-400/50 bg-purple-500/15 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-purple-200 transition-all hover:border-purple-300 hover:bg-purple-500/25 hover:text-white"
          >
            twitch.tv/ivooonnne →
          </a>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
