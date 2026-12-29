"use client";

import * as React from "react";
import { Crown, Flame, Gift } from "lucide-react";
import { cn } from "@/lib/utils";

interface GoalSnapshot {
  enabled?: boolean;
  current: number;
  target: number;
  completed: boolean;
  rewardLabel: string;
}

export function ObsGoalOverlayClient({
  token,
  initialTarget,
  initialRewardLabel,
  targetOverride,
  rewardOverride,
}: {
  token: string;
  initialTarget: number;
  initialRewardLabel: string;
  targetOverride?: number;
  rewardOverride?: string;
}) {
  const [goal, setGoal] = React.useState<GoalSnapshot>({
    current: 0,
    target: initialTarget,
    completed: false,
    rewardLabel: initialRewardLabel,
  });
  const [deltaPop, setDeltaPop] = React.useState<number | null>(null);
  const prevCurrentRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let popTimeout: number | undefined;

    async function poll() {
      try {
        const params = new URLSearchParams({ token });
        if (targetOverride !== undefined) {
          params.set("target", String(targetOverride));
        }
        if (rewardOverride !== undefined) {
          params.set("reward", rewardOverride);
        }
        const res = await fetch(`/api/v1/overlay/goal?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: GoalSnapshot };
        if (json.data && !cancelled) {
          const next = json.data;
          if (prevCurrentRef.current !== null && next.current > prevCurrentRef.current) {
            const diff = next.current - prevCurrentRef.current;
            setDeltaPop(diff);
            if (popTimeout) window.clearTimeout(popTimeout);
            popTimeout = window.setTimeout(() => setDeltaPop(null), 2200);
          }
          prevCurrentRef.current = next.current;
          setGoal(next);
        }
      } catch {
        // Ignore transient network hiccups in OBS
      }
    }

    void poll();
    const id = window.setInterval(() => void poll(), 10000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      if (popTimeout) window.clearTimeout(popTimeout);
    };
  }, [token, targetOverride, rewardOverride]);

  if (goal.enabled === false) return null;

  const pct = Math.min(100, Math.round((goal.current / Math.max(1, goal.target)) * 100));
  const isDefaultRaffle =
    goal.rewardLabel.trim().toUpperCase() === "2 PACKS IMMORTAL + 1 RADIANTE";

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-transparent p-4">
      <div
        className={cn(
          "flex w-full max-w-[600px] flex-col gap-2 rounded-2xl border-2 bg-obsidian/92 px-5 py-3 backdrop-blur-xl transition-all duration-500",
          goal.completed
            ? "animate-pulse border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.55)]"
            : deltaPop
              ? "border-amber-300/90 shadow-[0_0_45px_rgba(251,191,36,0.45)]"
              : "border-crimson-500/75 shadow-[0_0_36px_rgba(255,46,76,0.35)]",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {goal.completed ? (
              <Crown className="h-4 w-4 shrink-0 text-amber-300" />
            ) : (
              <Flame className="h-4 w-4 shrink-0 text-crimson-400" />
            )}
            <span className="font-display text-xs font-black uppercase tracking-[0.2em] text-white">
              {goal.completed ? "¡META CUMPLIDA!" : "META DE PACKS DEL DIRECTO"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {deltaPop ? (
              <span className="rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-black text-emerald-300">
                +{deltaPop}
              </span>
            ) : null}
            <span
              className={cn(
                "font-mono text-sm font-black transition-transform duration-300",
                deltaPop ? "scale-110 text-white" : "text-amber-300",
              )}
            >
              {goal.current} / {goal.target}{" "}
              <span className="text-[10px] text-slate-300">PACKS</span>
            </span>
          </div>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-graphite-950">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700",
              goal.completed
                ? "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500"
                : "bg-gradient-to-r from-crimson-600 via-crimson-500 to-amber-400",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5">
            <Gift
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                goal.completed ? "text-amber-300" : "text-crimson-400",
              )}
            />
            <span className="shrink-0 font-medium uppercase tracking-wider text-slate-300">
              {goal.completed ? "Se sortean:" : "Si llegamos se sortean:"}
            </span>
            {isDefaultRaffle ? (
              <div className="flex items-center gap-1.5">
                <span className="rounded-md border border-rose-400/50 bg-rose-500/20 px-1.5 py-0.5 font-display text-[10px] font-black uppercase tracking-wide text-rose-200">
                  2× Immortal
                </span>
                <span className="text-slate-400">+</span>
                <span className="rounded-md border border-amber-400/60 bg-amber-400/20 px-1.5 py-0.5 font-display text-[10px] font-black uppercase tracking-wide text-amber-200">
                  1× Radiante
                </span>
              </div>
            ) : (
              <span
                className={cn(
                  "truncate font-display font-black uppercase tracking-wide",
                  goal.completed ? "text-amber-300" : "text-white",
                )}
              >
                {goal.rewardLabel}
              </span>
            )}
          </div>
          <span className="shrink-0 font-mono text-[10px] font-bold text-slate-400">{pct}%</span>
        </div>
      </div>
    </div>
  );
}
