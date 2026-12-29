import Link from "next/link";
import {
  ArrowLeftRight,
  Award,
  Calendar,
  CheckCircle2,
  Crosshair,
  Lock,
  Settings,
  Sparkles,
  Tv,
  UserX,
} from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TacticalPanel,
  TacticalPanelContent,
  TacticalPanelHeader,
} from "@/components/ui/tactical-panel";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import type { UserAchievementDto } from "@/modules/achievements/domain/types";
import { listUserAchievements } from "@/modules/achievements/infrastructure/achievements.repository";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import type { InventoryCardEntry } from "@/modules/inventory/domain/types";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";
import { getVisibleProfileByUsername } from "@/modules/users/application/profile.service";
import type { PublicProfileDto } from "@/modules/users/domain/profile";
import { PublicAlbumBrowserClient } from "@/modules/users/presentation/public-album-browser-client";

type ProfileLoadResult =
  | {
      status: "ok";
      profile: PublicProfileDto;
      achievements: UserAchievementDto[];
      ownedCards: InventoryCardEntry[];
    }
  | { status: "private" }
  | { status: "not_found" }
  | { status: "unavailable" };

async function loadProfile(username: string): Promise<ProfileLoadResult> {
  const viewer = await getCurrentAuthContext();
  try {
    const profile = await getVisibleProfileByUsername(username, viewer);
    const [achievements, ownedCards] = await Promise.all([
      listUserAchievements(profile.id),
      inventoryRepository.listOwnedCardsForUser(profile.id),
    ]);
    return { status: "ok", profile, achievements, ownedCards };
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

  const { profile, achievements, ownedCards } = result;
  const unlockedAchievements = achievements.filter((a) => a.unlockedAt !== null);
  const rarityWeight: Record<string, number> = {
    LEGENDARY: 5,
    EPIC: 4,
    RARE: 3,
    UNCOMMON: 2,
    COMMON: 1,
  };
  const showcaseCards = [...ownedCards]
    .sort((a, b) => (rarityWeight[b.card.rarity.code] ?? 0) - (rarityWeight[a.card.rarity.code] ?? 0))
    .slice(0, 3);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <TwitchAvatar
              avatarUrl={profile.avatarUrl}
              displayName={profile.displayName}
              size="xl"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                  {profile.displayName}
                </h1>
                <Badge variant="crimson">Nivel {profile.level}</Badge>
                {!profile.isProfilePublic ? <Badge variant="default">Privado</Badge> : null}
                {profile.favoriteAgent ? (
                  <Badge variant="default">
                    <Crosshair className="h-3 w-3 text-crimson-400" />
                    Main {profile.favoriteAgent}
                  </Badge>
                ) : null}
                {profile.favoriteRole ? (
                  <Badge variant="rare">{profile.favoriteRole}</Badge>
                ) : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-purple-300">
                  <Tv className="h-3.5 w-3.5" />@{profile.username}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  Coleccionista desde {new Date(profile.joinedAt).toLocaleDateString("es-ES")}
                </span>
              </div>
              {profile.collectorTitle ? (
                <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {profile.collectorTitle}
                </p>
              ) : null}
              {profile.bio ? (
                <p className="mt-2 max-w-xl text-sm text-slate-300">{profile.bio}</p>
              ) : null}
            </div>
          </div>

          {profile.isOwner ? (
            <Button asChild variant="secondary" size="sm">
              <Link href="/profile">
                <Settings className="h-3.5 w-3.5" />
                Editar mi perfil
              </Link>
            </Button>
          ) : (
            <Button asChild variant="primary" size="sm">
              <Link href={`/trades?to=${encodeURIComponent(profile.username)}`}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Proponer intercambio
              </Link>
            </Button>
          )}
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Top 3 Showcase Cards */}
      {showcaseCards.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-black uppercase tracking-[0.2em] text-amber-300">
              ★ Vitrina de Cartas Destacadas ({showcaseCards.length}/3)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {showcaseCards.map((entry) => (
              <div
                key={entry.card.id}
                className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-graphite-900/90 p-3 shadow-lg"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-obsidian font-mono text-xs font-black text-amber-300">
                  {entry.card.rarity.code.slice(0, 3)}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-black uppercase text-white">
                    {entry.card.name}
                  </p>
                  <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {entry.card.category.name} · {entry.card.rarity.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Cartas Únicas", value: profile.stats.uniqueCardsCount },
          { label: "Cartas Totales", value: profile.stats.totalCardsCount },
          { label: "Legendarias", value: profile.stats.legendaryCardsCount },
          { label: "Packs Abiertos", value: profile.stats.packsOpenedCount },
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

      {/* Public Album & Tradeable Duplicates Browser */}
      <PublicAlbumBrowserClient
        ownerUsername={profile.username}
        ownerDisplayName={profile.displayName}
        isOwner={profile.isOwner}
        entries={ownedCards}
      />

      {/* Unlocked Achievements Showcase */}
      <TacticalPanel>
        <TacticalPanelHeader className="flex-row items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
              <Award className="h-5 w-5 text-crimson-400" />
              Logros Desbloqueados
            </h2>
            <p className="text-xs text-slate-400">
              Insignias conseguidas en GUTACREW CARDS | TACTICAL FAN COLLECTION.
            </p>
          </div>
          <Badge variant="crimson">
            {unlockedAchievements.length} / {achievements.length}
          </Badge>
        </TacticalPanelHeader>
        <TacticalPanelContent>
          {unlockedAchievements.length === 0 ? (
            <p className="text-xs text-slate-400">
              Este coleccionista todavía no ha desbloqueado logros.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {unlockedAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-950/20 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold uppercase text-white">
                      {ach.name}
                    </p>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  </div>
                  <p className="text-xs text-slate-400">{ach.description}</p>
                </div>
              ))}
            </div>
          )}
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
