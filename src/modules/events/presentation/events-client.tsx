"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Gift, Sparkles } from "lucide-react";
import { ErrorBanner } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import type { EventOverviewDto } from "@/modules/events/domain/types";

const PHASE_BADGE: Record<
  EventOverviewDto["phase"],
  { label: string; variant: "crimson" | "rare" | "default" }
> = {
  LIVE: { label: "EN VIVO", variant: "crimson" },
  UPCOMING: { label: "PRÓXIMAMENTE", variant: "rare" },
  ENDED: { label: "FINALIZADO", variant: "default" },
};

export function EventsClient({
  events,
  isAuthenticated,
}: {
  events: EventOverviewDto[];
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [claimingId, setClaimingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [claimedMessage, setClaimedMessage] = React.useState<string | null>(null);

  async function handleClaim(eventSlug: string, rewardId: string) {
    setClaimingId(rewardId);
    setError(null);
    setClaimedMessage(null);

    try {
      const res = await fetch(`/api/v1/events/${eventSlug}/claim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ rewardId }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo reclamar la recompensa.");
      }
      setClaimedMessage("¡Recompensa de evento reclamada y acreditada en tu cuenta!");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al reclamar recompensa.");
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? <ErrorBanner message={error} /> : null}
      {claimedMessage ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          {claimedMessage}
        </div>
      ) : null}

      <div className="grid gap-6">
        {events.map((ev) => {
          const badge = PHASE_BADGE[ev.phase];
          return (
            <TacticalPanel
              key={ev.id}
              className={ev.phase === "LIVE" ? "border-crimson-500/45" : "border-white/10"}
            >
              <TacticalPanelContent className="flex flex-col gap-5 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5 text-crimson-400" />
                      {new Date(ev.startsAt).toLocaleDateString("es-ES")} —{" "}
                      {new Date(ev.endsAt).toLocaleDateString("es-ES")}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                    {ev.name}
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
                    {ev.description}
                  </p>
                </div>

                {ev.rewards.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {ev.rewards.map((reward) => {
                      const label =
                        typeof reward.rewardConfig.label === "string"
                          ? reward.rewardConfig.label
                          : reward.rewardType === "GUTOCOINS"
                            ? `${String(reward.rewardConfig.amount ?? 0)} GutoCredits`
                            : `Recompensa ${reward.rewardType}`;
                      const alreadyClaimed = reward.userClaimsCount >= reward.maxClaimsPerUser;

                      return (
                        <div
                          key={reward.id}
                          className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-obsidian/75 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-crimson-500/35 bg-crimson-500/10 text-crimson-400">
                              <Gift className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-white">{label}</p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                                Reclamadas: {reward.claimedCount}
                                {reward.globalCap ? ` / ${reward.globalCap}` : ""}
                              </p>
                            </div>
                          </div>

                          {!isAuthenticated ? (
                            <Button asChild size="sm" variant="secondary">
                              <Link href="/login?next=/events">Entrar para reclamar</Link>
                            </Button>
                          ) : alreadyClaimed ? (
                            <Badge variant="uncommon">
                              <Sparkles className="h-3 w-3" />
                              Reclamada
                            </Badge>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled={!reward.canUserClaim || claimingId === reward.id}
                              onClick={() => handleClaim(ev.slug, reward.id)}
                            >
                              {claimingId === reward.id ? "Reclamando..." : "Reclamar"}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </div>
    </div>
  );
}
