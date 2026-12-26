import { getConfiguredOverlayToken } from "@/app/api/v1/overlay/events/route";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { ObsOverlayClient } from "@/modules/twitch/presentation/obs-overlay-client";

export const dynamic = "force-dynamic";

export default async function OverlayPage({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string;
    mute?: string;
    test?: string;
    loop?: string;
    vol?: string;
  }>;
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
          Token de Overlay OBS inválido o faltante. Copia tu URL privada en{" "}
          <strong className="text-white">/admin → Configuración</strong>.
        </div>
      </div>
    );
  }

  const testMode =
    sp.test === "epic"
      ? "epic"
      : sp.test === "legendary"
        ? "legendary"
        : sp.test === "reward"
          ? "reward"
          : null;

  const loop = sp.loop === "1" || sp.loop === "true";
  const parsedVol = sp.vol ? Number.parseFloat(sp.vol) : Number.NaN;
  const volume = Number.isFinite(parsedVol) ? Math.max(0.1, Math.min(1, parsedVol)) : 0.72;

  return (
    <ObsOverlayClient
      token={provided}
      muted={sp.mute === "1" || sp.mute === "true"}
      testMode={testMode}
      channel="all"
      loop={loop}
      volume={volume}
    />
  );
}
