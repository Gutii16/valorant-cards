import { redirect } from "next/navigation";
import { Lock, ShieldCheck, Sparkles, Tv } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { ErrorBanner } from "@/components/feedback/states";
import { publicEnv } from "@/lib/env";
import { sanitizeRelativeRedirect } from "@/lib/security/oauth";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";

const ERROR_MESSAGES: Record<string, string> = {
  twitch_not_configured:
    "Las credenciales TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET aún no están configuradas en el servidor (.env.local).",
  twitch_denied: "Cancelaste la autorización en Twitch. Puedes intentarlo de nuevo cuando quieras.",
  invalid_state:
    "La sesión de autorización expiró o no superó la verificación de seguridad (state/PKCE). Inténtalo nuevamente.",
  account_banned: "Tu cuenta se encuentra suspendida por el equipo de administración.",
  oauth_failed: "No se pudo completar el inicio de sesión con Twitch. Inténtalo de nuevo.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRelativeRedirect(params.next, "/album");
  const auth = await getCurrentAuthContext();

  if (auth && !auth.user.isBanned) {
    redirect(nextPath);
  }

  const errorMessage = params.error ? ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES.oauth_failed : null;
  const twitchStartUrl = `/api/v1/auth/twitch?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-14 sm:px-6 lg:py-20">
      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col gap-6 p-7 sm:p-9">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Badge variant="crimson">
                <Sparkles className="h-3 w-3" />
                {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}
              </Badge>
              <Badge variant="default">OAuth 2.0 + PKCE</Badge>
            </div>
            <h1 className="font-display text-3xl font-black uppercase tracking-wide text-white">
              Acceso de Coleccionista
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              Inicia sesión con tu cuenta de Twitch para acceder a tu álbum personal, abrir packs,
              gestionar tu inventario de GutoCredits e intercambiar cartas con la comunidad.
            </p>
          </div>

          {errorMessage ? <ErrorBanner title="Inicio de sesión interrumpido" message={errorMessage} /> : null}

          <Button asChild size="lg" className="w-full">
            <a href={twitchStartUrl}>
              <Tv className="h-4 w-4" />
              Continuar con Twitch
            </a>
          </Button>

          <div className="grid gap-3 border-t border-white/10 pt-5 text-xs text-slate-400">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-crimson-400" />
              <span>
                Tu identidad se vincula mediante tu <strong className="text-slate-200">Twitch ID</strong>{" "}
                inmutable: aunque cambies tu nombre visible en Twitch, conservarás siempre tu álbum y
                cartas.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-crimson-400" />
              <span>
                Solo solicitamos tu perfil básico público de Twitch (sin contraseña ni permisos de
                chat/email). Sesiones protegidas con cookies <code className="text-slate-200">HttpOnly</code>.
              </span>
            </div>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
