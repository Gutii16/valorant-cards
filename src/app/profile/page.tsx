import { eq } from "drizzle-orm";
import Link from "next/link";
import {
  Award,
  Coins,
  Copy,
  Crosshair,
  Crown,
  ExternalLink,
  Layers,
  Package,
  Shield,
  Sparkles,
  Trophy,
  Tv,
} from "lucide-react";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { getDb, schema } from "@/lib/db/client";
import { listUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
import { AchievementsGridClient } from "@/modules/achievements/presentation/achievements-grid-client";
import { requirePageAuth } from "@/modules/auth/application/guards";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";
import { computeLevelFromXp } from "@/modules/users/domain/level";
import { ProfileSettingsClient } from "@/modules/users/presentation/profile-settings-client";
import { ProfileShowcaseEditorClient } from "@/modules/users/presentation/profile-showcase-editor-client";

export default async function PrivateProfilePage() {
  const auth = await requirePageAuth("/profile");
  const xpInfo = computeLevelFromXp(auth.user.xp);
  const db = getDb();
  const [activeSessions, achievements, ownedCards, userShowcaseRows] = await Promise.all([
    authRepository.listActiveSessionsForUser(auth.user.id, auth.sessionId),
    listUserAchievements(auth.user.id),
    inventoryRepository.listOwnedCardsForUser(auth.user.id),
    db
      .select({ showcaseCardIds: schema.users.showcaseCardIds })
      .from(schema.users)
      .where(eq(schema.users.id, auth.user.id))
      .limit(1),
  ]);
  const showcaseCardIds = userShowcaseRows[0]?.showcaseCardIds ?? [];
  const completionPct = (auth.stats.albumCompletionBps / 100).toFixed(1);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Tactical Collector Dossier Hero */}
      <TacticalPanel className="relative overflow-hidden border-crimson-500/40 bg-gradient-to-br from-[#1b101b] via-graphite-900 to-graphite-950 shadow-[0_20px_60px_-20px_rgba(255,46,76,0.3)]">
        <div className="card-art-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-crimson-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-64 w-64 rounded-full bg-purple-500/15 blur-3xl" />
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 border-t-2 border-l-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-4 w-4 border-t-2 border-r-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-4 w-4 border-b-2 border-l-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-4 w-4 border-r-2 border-b-2 border-crimson-400/80" />

        <TacticalPanelContent className="relative z-10 flex flex-col gap-6 p-6 sm:p-7">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div className="relative shrink-0">
                <div className="rounded-2xl bg-gradient-to-br from-crimson-500 via-purple-500 to-amber-400 p-[2px] shadow-[0_0_28px_rgba(255,46,76,0.4)]">
                  <TwitchAvatar
                    avatarUrl={auth.user.avatarUrl}
                    displayName={auth.user.displayName}
                    size="xl"
                    className="rounded-[14px]"
                  />
                </div>
                <span className="absolute -right-2 -bottom-2 rounded-md border border-crimson-400/60 bg-obsidian px-2 py-0.5 font-mono text-[11px] font-black text-crimson-300 shadow-lg">
                  N{auth.user.level}
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-3xl font-black uppercase tracking-wide text-white">
                    {auth.user.displayName}
                  </h1>
                  {auth.user.roles.includes("ADMIN") ? (
                    <Badge variant="legendary">
                      <Shield className="h-3 w-3" />
                      ADMIN
                    </Badge>
                  ) : null}
                  {auth.user.favoriteAgent ? (
                    <Badge variant="default" className="border-crimson-500/35 bg-crimson-500/10">
                      <Crosshair className="h-3 w-3 text-crimson-400" />
                      Main {auth.user.favoriteAgent}
                    </Badge>
                  ) : null}
                  {auth.user.favoriteRole ? (
                    <Badge variant="rare">{auth.user.favoriteRole}</Badge>
                  ) : null}
                </div>

                <p className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 text-purple-300">
                    <Tv className="h-3.5 w-3.5" />@{auth.user.username}
                  </span>
                  <span>{"//"}</span>
                  <span>Twitch ID: {auth.user.twitchId}</span>
                </p>

                {auth.user.collectorTitle ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Sparkles className="h-3 w-3 text-amber-400" />« {auth.user.collectorTitle} »
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-crimson-500/40 bg-obsidian/70 px-4 py-2.5 shadow-inner">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson-300">
                  Saldo GutoCredits
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xl font-black text-white">
                  <Coins className="h-4 w-4 text-crimson-400" />
                  {auth.walletBalance.toLocaleString("es-ES")}
                </p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/profile/${auth.user.username}`}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ver perfil público
                </Link>
              </Button>
            </div>
          </div>

          {/* Integrated XP & Album Progress Bars */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-obsidian/65 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-mono font-bold uppercase tracking-wider text-slate-300">
                  Experiencia · Nivel {auth.user.level}
                </span>
                <span className="font-mono text-[11px] font-semibold text-crimson-300">
                  {xpInfo.currentLevelXp} / {xpInfo.nextLevelXp} XP
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-crimson-600 to-crimson-400"
                  style={{ width: `${xpInfo.progressPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-obsidian/65 p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-mono font-bold uppercase tracking-wider text-slate-300">
                  Progreso del Álbum
                </span>
                <span className="font-mono text-[11px] font-semibold text-amber-300">
                  {completionPct}% completado
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-crimson-500 via-purple-500 to-amber-400"
                  style={{ width: `${Math.min(100, Number(completionPct))}%` }}
                />
              </div>
            </div>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Color-Coded 6-KPI Grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "Cartas Únicas",
            value: auth.stats.uniqueCardsCount,
            icon: Layers,
            accent: "text-crimson-400 border-crimson-500/25",
          },
          {
            label: "Cartas Totales",
            value: auth.stats.totalCardsCount,
            icon: Copy,
            accent: "text-sky-400 border-sky-500/25",
          },
          {
            label: "Legendarias",
            value: auth.stats.legendaryCardsCount,
            icon: Crown,
            accent: "text-amber-400 border-amber-500/30",
          },
          {
            label: "Packs Abiertos",
            value: auth.stats.packsOpenedCount,
            icon: Package,
            accent: "text-purple-400 border-purple-500/25",
          },
          {
            label: "Colecciones 100%",
            value: auth.stats.completedCollectionsCount,
            icon: Trophy,
            accent: "text-emerald-400 border-emerald-500/25",
          },
          {
            label: "Álbum",
            value: `${completionPct}%`,
            icon: Award,
            accent: "text-rose-400 border-rose-500/25",
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <TacticalPanel
              key={metric.label}
              className={`border ${metric.accent.split(" ")[1]} bg-graphite-900/75`}
            >
              <TacticalPanelContent className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-2xl font-black text-white">{metric.value}</p>
                  <Icon className={`h-4 w-4 ${metric.accent.split(" ")[0]}`} />
                </div>
                <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {metric.label}
                </p>
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </div>

      {/* Customizable Top 3 Showcase Cards */}
      <ProfileShowcaseEditorClient
        ownedCards={ownedCards}
        initialShowcaseIds={showcaseCardIds}
      />

      {/* Achievements Showcase with GutoCredits Rewards + Sync Button */}
      <AchievementsGridClient achievements={achievements} />

      <ProfileSettingsClient
        twitchIdentity={{
          username: auth.user.username,
          displayName: auth.user.displayName,
          avatarUrl: auth.user.avatarUrl,
        }}
        initialIsPublic={auth.user.isProfilePublic}
        initialBio={auth.user.bio}
        initialFavoriteAgent={auth.user.favoriteAgent}
        initialFavoriteRole={auth.user.favoriteRole}
        initialCollectorTitle={auth.user.collectorTitle}
        initialSessions={activeSessions.map((s) => ({
          id: s.id,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.isCurrent,
        }))}
      />
    </div>
  );
}
