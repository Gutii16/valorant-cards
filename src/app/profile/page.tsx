import Link from "next/link";
import { Coins, Crosshair, ExternalLink, Shield, Sparkles, Tv } from "lucide-react";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { listUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
import { AchievementsGridClient } from "@/modules/achievements/presentation/achievements-grid-client";
import { requirePageAuth } from "@/modules/auth/application/guards";
import { authRepository } from "@/modules/auth/infrastructure/auth.repository";
import { computeLevelFromXp } from "@/modules/users/domain/level";
import { ProfileSettingsClient } from "@/modules/users/presentation/profile-settings-client";

export default async function PrivateProfilePage() {
  const auth = await requirePageAuth("/profile");
  const xpInfo = computeLevelFromXp(auth.user.xp);
  const [activeSessions, achievements] = await Promise.all([
    authRepository.listActiveSessionsForUser(auth.user.id, auth.sessionId),
    listUserAchievements(auth.user.id),
  ]);
  const completionPct = (auth.stats.albumCompletionBps / 100).toFixed(1);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <TwitchAvatar
              avatarUrl={auth.user.avatarUrl}
              displayName={auth.user.displayName}
              size="xl"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                  {auth.user.displayName}
                </h1>
                <Badge variant="crimson">Nivel {auth.user.level}</Badge>
                {auth.user.roles.includes("ADMIN") ? (
                  <Badge variant="legendary">
                    <Shield className="h-3 w-3" />
                    ADMIN
                  </Badge>
                ) : null}
                {auth.user.favoriteAgent ? (
                  <Badge variant="default">
                    <Crosshair className="h-3 w-3 text-crimson-400" />
                    Main {auth.user.favoriteAgent}
                  </Badge>
                ) : null}
                {auth.user.favoriteRole ? (
                  <Badge variant="rare">{auth.user.favoriteRole}</Badge>
                ) : null}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 text-purple-300">
                  <Tv className="h-3 w-3" />@{auth.user.username}
                </span>
                <span>{"//"}</span>
                <span>Twitch ID: {auth.user.twitchId}</span>
              </p>
              {auth.user.collectorTitle ? (
                <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {auth.user.collectorTitle}
                </p>
              ) : null}
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 w-44 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-crimson-600 to-crimson-400"
                    style={{ width: `${xpInfo.progressPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {xpInfo.currentLevelXp} / {xpInfo.nextLevelXp} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border border-crimson-500/35 bg-crimson-500/10 px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson-300">
                Saldo GutoCredits
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xl font-bold text-white">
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
        </TacticalPanelContent>
      </TacticalPanel>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Cartas Únicas", value: auth.stats.uniqueCardsCount },
          { label: "Cartas Totales", value: auth.stats.totalCardsCount },
          { label: "Legendarias", value: auth.stats.legendaryCardsCount },
          { label: "Packs Abiertos", value: auth.stats.packsOpenedCount },
          { label: "Colecciones 100%", value: auth.stats.completedCollectionsCount },
          { label: "Álbum", value: `${completionPct}%` },
        ].map((metric) => (
          <TacticalPanel key={metric.label}>
            <TacticalPanelContent className="p-4">
              <p className="font-mono text-2xl font-bold text-white">{metric.value}</p>
              <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3 w-3 text-crimson-400" />
                {metric.label}
              </p>
            </TacticalPanelContent>
          </TacticalPanel>
        ))}
      </div>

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
