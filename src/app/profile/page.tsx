import Link from "next/link";
import { Award, CheckCircle2, Coins, ExternalLink, Shield, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent, TacticalPanelHeader } from "@/components/ui/tactical-panel";
import { listUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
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
  const unlockedCount = achievements.filter((a) => a.unlockedAt !== null).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="tactical-clip flex h-16 w-16 shrink-0 items-center justify-center bg-gradient-to-br from-crimson-500 to-crimson-600 font-display text-2xl font-black text-white">
              {auth.user.displayName.slice(0, 2).toUpperCase()}
            </div>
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
              </div>
              <p className="mt-1 font-mono text-xs text-slate-400">
                @{auth.user.username} {"//"} Twitch ID: {auth.user.twitchId}
              </p>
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
                Saldo Gutocoins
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
          { label: "Sobres Abiertos", value: auth.stats.packsOpenedCount },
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

      {/* Achievements Showcase */}
      <TacticalPanel>
        <TacticalPanelHeader className="flex-row items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
              <Award className="h-5 w-5 text-crimson-400" />
              Logros de Coleccionista
            </h2>
            <p className="text-xs text-slate-400">
              Se desbloquean automáticamente en servidor al abrir sobres y completar intercambios.
            </p>
          </div>
          <Badge variant="crimson">
            {unlockedCount} / {achievements.length} desbloqueados
          </Badge>
        </TacticalPanelHeader>
        <TacticalPanelContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((ach) => {
            const unlocked = ach.unlockedAt !== null;
            const pct = Math.min(100, Math.round((ach.progressValue / Math.max(1, ach.targetValue)) * 100));
            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between gap-3 rounded-lg border p-4 ${
                  unlocked
                    ? "border-emerald-500/40 bg-emerald-950/20"
                    : "border-white/10 bg-obsidian/70"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold uppercase text-white">
                      {ach.name}
                    </p>
                    {unlocked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <span className="font-mono text-[10px] text-slate-400">
                        +{ach.rewardGutocoins} GC
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{ach.description}</p>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[10px] text-slate-400">
                    <span>
                      {ach.progressValue}/{ach.targetValue}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full ${unlocked ? "bg-emerald-400" : "bg-crimson-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </TacticalPanelContent>
      </TacticalPanel>

      <ProfileSettingsClient
        initialIsPublic={auth.user.isProfilePublic}
        initialBio={auth.user.bio}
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
