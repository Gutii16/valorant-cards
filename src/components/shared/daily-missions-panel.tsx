"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Flame, Gift, Trophy } from "lucide-react";
import type { AllMissionsBonusDto, DailyMissionDto } from "@/app/api/v1/missions/daily/route";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";

export function DailyMissionsPanel({
  variant = "default",
  initialMissions,
  initialAllMissionsBonus,
}: {
  variant?: "default" | "sidebar";
  initialMissions?: DailyMissionDto[];
  initialAllMissionsBonus?: AllMissionsBonusDto | null;
}) {
  const isSidebar = variant === "sidebar";
  const router = useRouter();
  const [missions, setMissions] = React.useState<DailyMissionDto[] | null>(
    initialMissions ?? null,
  );
  const [allMissionsBonus, setAllMissionsBonus] = React.useState<AllMissionsBonusDto | null>(
    initialAllMissionsBonus ?? null,
  );
  const [claiming, setClaiming] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ type: "ok" | "err"; text: string } | null>(null);

  React.useEffect(() => {
    if (initialMissions) {
      setMissions(initialMissions);
      setAllMissionsBonus(initialAllMissionsBonus ?? null);
    }
  }, [initialMissions, initialAllMissionsBonus]);

  React.useEffect(() => {
    if (initialMissions) return;
    let active = true;
    fetch("/api/v1/missions/daily", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            data?: { missions: DailyMissionDto[]; allMissionsBonus?: AllMissionsBonusDto };
          } | null,
        ) => {
          if (active && json?.data?.missions) {
            setMissions(json.data.missions);
            setAllMissionsBonus(json.data.allMissionsBonus ?? null);
          }
        },
      )
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [initialMissions]);

  async function claimMission(code: DailyMissionDto["code"] | AllMissionsBonusDto["code"]) {
    setClaiming(code);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/missions/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionCode: code }),
      });
      const json = (await res.json()) as {
        data?: {
          missions: DailyMissionDto[];
          allMissionsBonus?: AllMissionsBonusDto;
          rewardLabel: string;
        };
        error?: { message?: string };
      };
      if (res.ok && json.data) {
        setMissions(json.data.missions);
        setAllMissionsBonus(json.data.allMissionsBonus ?? null);
        setNotice({
          type: "ok",
          text: `¡Recompensa reclamada: ${json.data.rewardLabel}! Ya está disponible abajo.`,
        });
        window.dispatchEvent(new CustomEvent("vc:packs-sync"));
        router.refresh();
      } else {
        setNotice({
          type: "err",
          text: json.error?.message ?? "No se pudo reclamar la misión. Inténtalo de nuevo.",
        });
      }
    } catch {
      setNotice({ type: "err", text: "Error de conexión al reclamar la misión." });
    } finally {
      setClaiming(null);
    }
  }

  if (!missions) return null;

  return (
    <TacticalPanel
      className={cn(
        "border-emerald-500/30 bg-graphite-900/85",
        !isSidebar && "mb-6",
      )}
    >
      <TacticalPanelContent className={cn("flex flex-col gap-3", isSidebar ? "p-4" : "p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-400" />
            <h2 className="font-display text-sm font-black uppercase tracking-wider text-white">
              Misiones Diarias / Semanales
            </h2>
          </div>
          {notice ? (
            <span
              className={cn(
                "text-xs font-semibold",
                notice.type === "err" ? "text-crimson-300" : "text-emerald-300",
              )}
            >
              {notice.text}
            </span>
          ) : (
            <span className="font-mono text-[10px] text-slate-400">
              {isSidebar ? "Diarias · Semanales" : "Diarias cada día · Semanales cada lunes"}
            </span>
          )}
        </div>

        <div
          className={cn(
            "grid gap-2.5",
            isSidebar ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-1" : "md:grid-cols-3 gap-3",
          )}
        >
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const isWeekly = m.cadence === "WEEKLY";
            return (
              <div
                key={m.code}
                className={cn(
                  "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5",
                  m.claimed
                    ? "border-emerald-500/35 bg-emerald-500/5"
                    : m.completed
                      ? "border-amber-400/60 bg-amber-500/10"
                      : isWeekly
                        ? "border-purple-400/35 bg-purple-950/20"
                        : "border-white/10 bg-obsidian/70",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider",
                          isWeekly
                            ? "bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/40"
                            : "bg-crimson-500/20 text-crimson-200 ring-1 ring-crimson-400/35",
                        )}
                      >
                        {isWeekly ? "Semanal" : "Diaria"}
                      </span>
                      <p className="font-display text-xs font-bold uppercase tracking-wide text-white">
                        {m.title}
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                      {m.rewardLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">{m.description}</p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          m.claimed || m.completed ? "bg-emerald-400" : "bg-crimson-500",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      {m.progress}/{m.target}
                    </p>
                  </div>

                  {m.claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reclamada
                    </span>
                  ) : m.completed ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={claiming !== null}
                      onClick={() => void claimMission(m.code)}
                    >
                      <Gift className="h-3.5 w-3.5" />
                      {claiming === m.code ? "..." : "Reclamar"}
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        {allMissionsBonus ? (
          <div
            className={cn(
              "mt-1 flex flex-col justify-between gap-3 rounded-xl border p-3.5",
              !isSidebar && "sm:flex-row sm:items-center p-4",
              allMissionsBonus.claimed
                ? "border-emerald-500/45 bg-emerald-500/10"
                : allMissionsBonus.completed
                  ? "border-amber-400/80 bg-gradient-to-r from-amber-500/15 via-crimson-500/10 to-sky-500/15 shadow-[0_0_28px_rgba(251,191,36,0.2)]"
                  : "border-amber-400/30 bg-gradient-to-r from-amber-950/25 via-obsidian/80 to-sky-950/25",
            )}
          >
            <div className="flex items-start gap-3 sm:items-center">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-xs font-black uppercase tracking-wider text-white sm:text-sm">
                    {allMissionsBonus.title}
                  </p>
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-black text-amber-200 ring-1 ring-amber-400/40">
                    {allMissionsBonus.rewardLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">{allMissionsBonus.description}</p>
                <div className="mt-2 flex items-center gap-2.5">
                  <div className="h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        allMissionsBonus.claimed || allMissionsBonus.completed
                          ? "bg-emerald-400"
                          : "bg-gradient-to-r from-amber-400 to-crimson-400",
                      )}
                      style={{
                        width: `${Math.min(100, Math.round((allMissionsBonus.progress / allMissionsBonus.target) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono text-[10px] font-bold text-slate-300">
                    {allMissionsBonus.progress}/{allMissionsBonus.target} misiones
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0">
              {allMissionsBonus.claimed ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Gran Premio reclamado
                </span>
              ) : allMissionsBonus.completed ? (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={claiming !== null}
                  onClick={() => void claimMission("ALL_MISSIONS_BONUS")}
                >
                  <Gift className="h-4 w-4" />
                  {claiming === "ALL_MISSIONS_BONUS" ? "Reclamando..." : "Reclamar Gran Premio"}
                </Button>
              ) : (
                <span className="font-mono text-[11px] text-slate-400">
                  Te faltan {allMissionsBonus.target - allMissionsBonus.progress}
                </span>
              )}
            </div>
          </div>
        ) : null}
      </TacticalPanelContent>
    </TacticalPanel>
  );
}
