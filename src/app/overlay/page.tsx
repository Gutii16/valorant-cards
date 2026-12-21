import { getConfiguredOverlayToken } from "@/app/api/v1/overlay/events/route";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { ObsOverlayClient } from "@/modules/twitch/presentation/obs-overlay-client";

export const dynamic = "force-dynamic";

export default async function OverlayPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; mute?: string; test?: string }>;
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
    sp.test === "legendary"
      ? "legendary"
      : sp.test === "epic"
        ? "epic"
        : sp.test === "reward"
          ? "reward"
          : sp.test === "pack"
            ? "pack"
            : null;

  return (
    <ObsOverlayClient
      token={provided}
      muted={sp.mute === "1" || sp.mute === "true"}
      testMode={testMode}
    />
  );
}
