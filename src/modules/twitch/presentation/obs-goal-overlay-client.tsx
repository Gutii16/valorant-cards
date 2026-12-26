"use client";

import * as React from "react";
import { Crown, Flame } from "lucide-react";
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
  target,
  rewardLabel,
}: {
  token: string;
  target: number;
  rewardLabel: string;
}) {
  const [goal, setGoal] = React.useState<GoalSnapshot>({
    current: 0,
    target,
    completed: false,
    rewardLabel,
  });

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function poll() {
      try {
        const params = new URLSearchParams({
          token,
          target: String(target),
          reward: rewardLabel,
        });
        const res = await fetch(`/api/v1/overlay/goal?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: GoalSnapshot };
        if (json.data && !cancelled) {
          setGoal(json.data);
        }
      } catch {
        // Ignore transient network hiccups in OBS
      }
    }

    void poll();
    const id = window.setInterval(() => void poll(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [token, target, rewardLabel]);

  if (goal.enabled === false) return null;

  const pct = Math.min(100, Math.round((goal.current / Math.max(1, goal.target)) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-transparent p-3">
      <div
        className={cn(
          "flex w-full max-w-[600px] flex-col gap-2 rounded-2xl border-2 bg-obsidian/90 px-5 py-3.5 backdrop-blur-xl",
          goal.completed
            ? "border-amber-400 shadow-[0_0_55px_rgba(251,191,36,0.55)]"
            : "border-crimson-500/75 shadow-[0_0_40px_rgba(255,46,76,0.35)]",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {goal.completed ? (
              <Crown className="h-4 w-4 text-amber-300" />
            ) : (
              <Flame className="h-4 w-4 text-crimson-400" />
            )}
            <span className="font-display text-xs font-black uppercase tracking-[0.2em] text-white">
              {goal.completed ? `⚡ ¡META CUMPLIDA! ${goal.rewardLabel}` : `META DEL DIRECTO · ${goal.rewardLabel}`}
            </span>
          </div>
          <span className="font-mono text-sm font-black text-amber-300">
            {goal.current} / {goal.target}
          </span>
        </div>

        <div className="h-3.5 w-full overflow-hidden rounded-full border border-white/15 bg-graphite-950">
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
      </div>
    </div>
  );
}
