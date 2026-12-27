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
          <div className="grid gap-4 md:grid-cols-3">
            {result.entries.slice(0, 3).map((entry) => {
              const rankBorder =
                entry.rank === 1
                  ? "border-amber-400/60 bg-gradient-to-b from-amber-500/12 to-graphite-900"
                  : entry.rank === 2
                    ? "border-slate-300/45 bg-gradient-to-b from-slate-400/10 to-graphite-900"
                    : "border-orange-500/45 bg-gradient-to-b from-orange-500/10 to-graphite-900";

              return (
                <TacticalPanel key={entry.userId} className={rankBorder}>
                  <TacticalPanelContent className="flex flex-col gap-4 p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-2xl font-black text-white">
                        #{entry.rank}
                      </span>
                      <Badge variant={entry.rank === 1 ? "legendary" : "crimson"}>
                        {currentMeta.formatValue(entry)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                      <TwitchAvatar
                        avatarUrl={entry.avatarUrl}
                        displayName={entry.displayName}
                        size="md"
                        className="shrink-0 ring-2 ring-white/15"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {entry.isProfilePublic ? (
                            <Link
                              href={`/profile/${entry.username}`}
                              className="block truncate font-display text-lg font-bold uppercase text-white hover:text-crimson-300"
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
                        <p className="font-mono text-xs text-slate-400">
                          Nivel {entry.level} · {entry.albumCompletionPct}% álbum
                        </p>
                      </div>
                    </div>
                  </TacticalPanelContent>
                </TacticalPanel>
              );
            })}
          </div>

          {/* Full Ranking List */}
          <TacticalPanel>
            <div className="divide-y divide-white/8">
              {result.entries.map((entry) => (
                <div
                  key={entry.userId}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-4">
                    <span className="w-8 font-mono text-sm font-bold text-slate-400">
                      #{entry.rank}
                    </span>
                    <TwitchAvatar
                      avatarUrl={entry.avatarUrl}
                      displayName={entry.displayName}
                      size="sm"
                      className="shrink-0 ring-1 ring-white/15"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.isProfilePublic ? (
                          <Link
                            href={`/profile/${entry.username}`}
                            className="font-semibold text-white hover:text-crimson-300"
                          >
                            {entry.displayName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-white">{entry.displayName}</span>
                        )}
                        <CommunityRoleBadge badge={entry.communityBadge} compact />
                      </div>
                      <p className="font-mono text-[11px] text-slate-500">
                        @{entry.username} · N{entry.level}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="hidden font-mono text-slate-400 sm:inline">
                      {entry.uniqueCardsCount} únicas · {entry.legendaryCardsCount} leg. ·{" "}
                      {entry.albumCompletionPct}%
                    </span>
                    <span className="rounded bg-crimson-500/15 px-3 py-1 font-mono font-bold text-crimson-200 ring-1 ring-crimson-500/35">
                      {currentMeta.formatValue(entry)}
                    </span>
                    {entry.isProfilePublic ? (
                      <Link
                        href={`/profile/${entry.username}`}
                        className="rounded-md border border-white/15 bg-graphite-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-crimson-500/50 hover:text-white"
                      >
                        Ver álbum →
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </TacticalPanel>
        </div>
      )}
    </div>
  );
}
