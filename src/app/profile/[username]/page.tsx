import Link from "next/link";
import { Calendar, Lock, Settings, Sparkles, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { EmptyState } from "@/components/feedback/states";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { getVisibleProfileByUsername } from "@/modules/users/application/profile.service";
import type { PublicProfileDto } from "@/modules/users/domain/profile";

type ProfileLoadResult =
  | { status: "ok"; profile: PublicProfileDto }
  | { status: "private" }
  | { status: "not_found" }
  | { status: "unavailable" };

async function loadProfile(username: string): Promise<ProfileLoadResult> {
  const viewer = await getCurrentAuthContext();
  try {
    const profile = await getVisibleProfileByUsername(username, viewer);
    return { status: "ok", profile };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { status: "private" };
    }
    if (error instanceof NotFoundError) {
      return { status: "not_found" };
    }
    return { status: "unavailable" };
  }
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const result = await loadProfile(username);

  if (result.status === "private") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Perfil Privado"
          description={`El perfil de @${username} está configurado como privado por su propietario.`}
          action={
            <Button asChild variant="secondary">
              <Link href="/leaderboard">Ver Ranking Comunitario</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (result.status === "not_found") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<UserX className="h-6 w-6" />}
          title="Coleccionista no encontrado"
          description={`No existe ningún perfil registrado con el usuario @${username}.`}
          action={
            <Button asChild variant="secondary">
              <Link href="/">Volver al inicio</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<UserX className="h-6 w-6" />}
          title="Servicio de perfiles no disponible"
          description="No se pudo consultar la base de datos en este momento. Verifica la conexión PostgreSQL/Supabase."
        />
      </div>
    );
  }

  const { profile } = result;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="tactical-clip flex h-16 w-16 shrink-0 items-center justify-center bg-gradient-to-br from-crimson-500 to-crimson-600 font-display text-2xl font-black text-white">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                  {profile.displayName}
                </h1>
                <Badge variant="crimson">Nivel {profile.level}</Badge>
                {!profile.isProfilePublic ? <Badge variant="default">Privado</Badge> : null}
              </div>
              <p className="mt-1 font-mono text-xs text-slate-400">@{profile.username}</p>
              {profile.bio ? (
                <p className="mt-2 max-w-xl text-sm text-slate-300">{profile.bio}</p>
              ) : null}
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
                Coleccionista desde {new Date(profile.joinedAt).toLocaleDateString("es-ES")}
              </p>
            </div>
          </div>

          {profile.isOwner ? (
            <Button asChild variant="secondary" size="sm">
              <Link href="/profile">
                <Settings className="h-3.5 w-3.5" />
                Configurar mi perfil
              </Link>
            </Button>
          ) : null}
        </TacticalPanelContent>
      </TacticalPanel>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Cartas Únicas", value: profile.stats.uniqueCardsCount },
          { label: "Cartas Totales", value: profile.stats.totalCardsCount },
          { label: "Legendarias", value: profile.stats.legendaryCardsCount },
          { label: "Sobres Abiertos", value: profile.stats.packsOpenedCount },
          { label: "Colecciones 100%", value: profile.stats.completedCollectionsCount },
          { label: "Álbum", value: `${profile.stats.albumCompletionPct}%` },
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
    </div>
  );
}
