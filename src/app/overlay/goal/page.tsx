import { getConfiguredOverlayToken } from "@/app/api/v1/overlay/events/route";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { ObsGoalOverlayClient } from "@/modules/twitch/presentation/obs-goal-overlay-client";

export const dynamic = "force-dynamic";

export default async function OverlayGoalPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; target?: string; reward?: string }>;
}) {
  const sp = await searchParams;
  const provided = sp.token?.trim() ?? "";
  const configured = await getConfiguredOverlayToken();
  const isValid =
    Boolean(configured) && Boolean(provided) && timingSafeEqualStrings(provided, configured);

  if (!isValid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent p-6 text-center">
        <div className="rounded-xl border border-crimson-500/40 bg-obsidian/90 px-6 py-4 text-xs text-slate-300">
          Token de Overlay OBS inválido o faltante.
        </div>
      </div>
    );
  }

  const parsedTarget = Number.parseInt(sp.target ?? "50", 10);
  const target = Number.isFinite(parsedTarget) ? Math.max(5, Math.min(1000, parsedTarget)) : 50;
  const rewardLabel = sp.reward?.trim() || "HORA DORADA";

  return <ObsGoalOverlayClient token={provided} target={target} rewardLabel={rewardLabel} />;
}
