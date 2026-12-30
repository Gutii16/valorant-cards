"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Lock,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TacticalPanel,
  TacticalPanelContent,
  TacticalPanelHeader,
} from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import type { UserAchievementDto } from "@/modules/achievements/domain/types";

const PAGE_SIZE = 9;

export function AchievementsGridClient({
  achievements,
}: {
  achievements: UserAchievementDto[];
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"all" | "unlocked" | "pending">("all");
  const [page, setPage] = React.useState(1);
  const [syncing, setSyncing] = React.useState(false);
  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);

  const unlockedCount = achievements.filter((a) => a.unlockedAt !== null).length;
  const readyToClaimCount = achievements.filter(
    (a) => a.unlockedAt === null && a.progressValue >= a.targetValue,
  ).length;
  const totalEarnableGc = achievements.reduce((sum, a) => sum + a.rewardGutocoins, 0);
  const earnedGc = achievements
    .filter((a) => a.unlockedAt !== null)
    .reduce((sum, a) => sum + a.rewardGutocoins, 0);

  const specialMysteryAchievement = React.useMemo(
    () => achievements.find((a) => a.code === "ALBUM_100_MYSTERY") ?? null,
    [achievements],
  );
  const regularAchievements = React.useMemo(
    () => achievements.filter((a) => a.code !== "ALBUM_100_MYSTERY"),
    [achievements],
  );

  const filtered = React.useMemo(() => {
    const list =
      filter === "unlocked"
        ? regularAchievements.filter((a) => a.unlockedAt !== null)
        : filter === "pending"
          ? regularAchievements.filter((a) => a.unlockedAt === null)
          : regularAchievements;

    // Sort: ready-to-claim first, then unlocked, then highest completion %
    return [...list].sort((a, b) => {
      const aReady = a.unlockedAt === null && a.progressValue >= a.targetValue ? 1 : 0;
      const bReady = b.unlockedAt === null && b.progressValue >= b.targetValue ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      const aUnlocked = a.unlockedAt !== null ? 1 : 0;
      const bUnlocked = b.unlockedAt !== null ? 1 : 0;
      if (aUnlocked !== bUnlocked) return bUnlocked - aUnlocked;
      const aPct = a.progressValue / Math.max(1, a.targetValue);
      const bPct = b.progressValue / Math.max(1, b.targetValue);
      if (bPct !== aPct) return bPct - aPct;
      return a.rewardGutocoins - b.rewardGutocoins;
    });
  }, [achievements, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = React.useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  async function handleSyncAchievements() {
    if (syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/v1/achievements/sync", { method: "POST" });
      const json = (await res.json().catch(() => null)) as {
        data?: {
          newlyUnlocked: Array<{ name: string; rewardGutocoins: number }>;
          totalGutocoinsAwarded: number;
          totalXpAwarded: number;
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message ?? "No se pudieron comprobar los logros.");
      }

      if (json.data.newlyUnlocked.length > 0) {
        setSyncMessage(
          `¡${json.data.newlyUnlocked.length} logro(s) desbloqueado(s)! Has recibido +${json.data.totalGutocoinsAwarded.toLocaleString("es-ES")} GC` +
            (json.data.totalXpAwarded > 0 ? ` y +${json.data.totalXpAwarded} XP.` : "."),
        );
        router.refresh();
      } else {
        setSyncMessage("Todos tus logros actuales ya están al día.");
      }
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : "Error comprobando logros.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <TacticalPanel>
      <TacticalPanelHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
              <Award className="h-5 w-5 text-crimson-400" />
              Logros de Coleccionista
            </h2>
            <Badge variant="crimson">
              {unlockedCount} / {achievements.length}
            </Badge>
            <Badge variant="default">
              <Coins className="h-3 w-3 text-amber-300" />
              {earnedGc.toLocaleString("es-ES")} / {totalEarnableGc.toLocaleString("es-ES")} GC
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Cada logro desbloqueado otorga GutoCredits y XP automáticamente al abrir packs o al pulsar
            comprobar logros.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={readyToClaimCount > 0 ? "primary" : "secondary"}
            disabled={syncing}
            onClick={handleSyncAchievements}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
            {syncing
              ? "Comprobando..."
              : readyToClaimCount > 0
                ? `Reclamar ${readyToClaimCount} logro(s)`
                : "Comprobar logros"}
          </Button>
        </div>
      </TacticalPanelHeader>

      <TacticalPanelContent className="flex flex-col gap-4">
        {syncMessage ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: `Todos (${achievements.length})` },
              { id: "unlocked", label: `Desbloqueados (${unlockedCount})` },
              { id: "pending", label: `Pendientes (${achievements.length - unlockedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setPage(1);
              }}
              className={cn(
                "rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                filter === tab.id
                  ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                  : "border-white/10 bg-obsidian/60 text-slate-400 hover:border-white/25 hover:text-white",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {specialMysteryAchievement ? (
          (() => {
            const pct = Math.min(
              100,
              Math.round(
                (specialMysteryAchievement.progressValue /
                  Math.max(1, specialMysteryAchievement.targetValue)) *
                  100,
              ),
            );
            const reachedHalfway = pct >= 50;
            const isUnlocked = specialMysteryAchievement.unlockedAt !== null;
            return (
              <div
                className={cn(
                  "relative overflow-hidden rounded-xl border-2 p-5 transition-all",
                  isUnlocked
                    ? "border-emerald-400/75 bg-gradient-to-r from-emerald-950/60 via-amber-950/40 to-graphite-950 shadow-[0_0_32px_rgba(16,185,129,0.28)]"
                    : reachedHalfway
                      ? "border-amber-400/80 bg-gradient-to-r from-amber-950/55 via-crimson-950/40 to-purple-950/50 shadow-[0_0_36px_rgba(245,158,11,0.32)]"
                      : "border-amber-500/40 bg-gradient-to-r from-amber-950/30 via-graphite-900 to-graphite-950 shadow-[0_0_24px_rgba(245,158,11,0.14)]",
                )}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border",
                        isUnlocked
                          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                          : reachedHalfway
                            ? "border-amber-400/70 bg-amber-500/20 text-amber-300"
                            : "border-amber-500/35 bg-obsidian/80 text-amber-400",
                      )}
                    >
                      {isUnlocked ? <Crown className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="legendary">
                          {isUnlocked
                            ? "🏆 Premio Especial Desbloqueado"
                            : reachedHalfway
                              ? "🔥 ¡50%+ Alcanzado · Premio Secreto Cerca!"
                              : "🔒 Recompensa Especial Bloqueada"}
                        </Badge>
                        <span className="font-mono text-[11px] font-bold text-amber-300">
                          +{specialMysteryAchievement.rewardGutocoins.toLocaleString("es-ES")} GC · +
                          {specialMysteryAchievement.rewardXp.toLocaleString("es-ES")} XP + Premio
                          Secreto
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-black uppercase tracking-wide text-white">
                        {specialMysteryAchievement.name}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                        {specialMysteryAchievement.description}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-2xl font-black text-amber-300">{pct}%</p>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                      Progreso del Álbum
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-black/50">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      isUnlocked
                        ? "bg-gradient-to-r from-emerald-400 to-amber-300"
                        : "bg-gradient-to-r from-crimson-500 via-amber-400 to-yellow-300",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {paginated.map((ach) => {
            const unlocked = ach.unlockedAt !== null;
            const readyToClaim = !unlocked && ach.progressValue >= ach.targetValue;
            const pct = Math.min(
              100,
              Math.round((ach.progressValue / Math.max(1, ach.targetValue)) * 100),
            );

            return (
              <div
                key={ach.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-lg border p-4 transition-colors",
                  unlocked
                    ? "border-emerald-500/40 bg-emerald-950/20"
                    : readyToClaim
                      ? "border-amber-400/60 bg-amber-500/10"
                      : "border-white/10 bg-obsidian/70",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-bold uppercase text-white">
                      {ach.name}
                    </p>
                    {unlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />+{ach.rewardGutocoins.toLocaleString("es-ES")} GC
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                        <Coins className="h-3 w-3" />+{ach.rewardGutocoins.toLocaleString("es-ES")} GC
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{ach.description}</p>
                </div>

                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>
                      {ach.progressValue}/{ach.targetValue}
                      {ach.rewardXp > 0 ? ` · +${ach.rewardXp} XP` : ""}
                    </span>
                    <span className={readyToClaim ? "font-bold text-amber-300" : undefined}>
                      {readyToClaim ? "¡Listo para reclamar!" : `${pct}%`}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn(
                        "h-full transition-all",
                        unlocked
                          ? "bg-emerald-400"
                          : readyToClaim
                            ? "bg-amber-400"
                            : "bg-crimson-500",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            <span className="font-mono text-[11px] text-slate-400">
              Mostrando {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} de {filtered.length} logros
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </Button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={cn(
                    "h-8 min-w-8 rounded-md border px-2 font-mono text-xs font-bold transition-colors cursor-pointer",
                    pageNum === safePage
                      ? "border-crimson-500/70 bg-crimson-500/20 text-white"
                      : "border-white/10 bg-obsidian/70 text-slate-400 hover:border-white/25 hover:text-white",
                  )}
                >
                  {pageNum}
                </button>
              ))}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : null}
      </TacticalPanelContent>
    </TacticalPanel>
  );
}
