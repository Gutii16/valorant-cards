import { eq } from "drizzle-orm";
import Link from "next/link";
import {
  ArrowLeftRight,
  Award,
  Calendar,
  CheckCircle2,
  Copy,
  Crosshair,
  Crown,
  Layers,
  Lock,
  Package,
  Settings,
  Sparkles,
  Trophy,
  Tv,
  UserX,
} from "lucide-react";
import { CardArtwork } from "@/components/cards/card-artwork";
import { RARITY_VISUALS } from "@/components/cards/card-visuals";
import { EmptyState } from "@/components/feedback/states";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TacticalPanel,
  TacticalPanelContent,
  TacticalPanelHeader,
} from "@/components/ui/tactical-panel";
import { getDb, schema } from "@/lib/db/client";
import { ForbiddenError, NotFoundError } from "@/lib/http/errors";
import { cn } from "@/lib/utils";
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
      showcaseCardIds: string[];
    }
  | { status: "private" }
  | { status: "not_found" }
  | { status: "unavailable" };

async function loadProfile(username: string): Promise<ProfileLoadResult> {
  const viewer = await getCurrentAuthContext();
  try {
    const profile = await getVisibleProfileByUsername(username, viewer);
    const db = getDb();
    const [achievements, ownedCards, userShowcaseRows] = await Promise.all([
      listUserAchievements(profile.id),
      inventoryRepository.listOwnedCardsForUser(profile.id),
      db
        .select({ showcaseCardIds: schema.users.showcaseCardIds })
        .from(schema.users)
        .where(eq(schema.users.id, profile.id))
        .limit(1),
    ]);
    return {
      status: "ok",
      profile,
      achievements,
      ownedCards,
      showcaseCardIds: userShowcaseRows[0]?.showcaseCardIds ?? [],
    };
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

  const { profile, achievements, ownedCards, showcaseCardIds } = result;
  const unlockedAchievements = achievements.filter((a) => a.unlockedAt !== null);
  const rarityWeight: Record<string, number> = {
    LEGENDARY: 5,
    EPIC: 4,
    RARE: 3,
    UNCOMMON: 2,
    COMMON: 1,
  };
  const ownedById = new Map(ownedCards.map((entry) => [entry.card.id, entry]));
  const customShowcase = showcaseCardIds
    .map((id) => ownedById.get(id))
    .filter((entry): entry is InventoryCardEntry => Boolean(entry))
    .slice(0, 3);
  const showcaseCards =
    customShowcase.length > 0
      ? customShowcase
      : [...ownedCards]
          .sort(
            (a, b) =>
              (rarityWeight[b.card.rarity.code] ?? 0) - (rarityWeight[a.card.rarity.code] ?? 0),
          )
          .slice(0, 3);

  const achievementPct =
    achievements.length > 0
      ? Math.round((unlockedAchievements.length / achievements.length) * 100)
      : 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Tactical Collector Dossier Hero */}
      <TacticalPanel className="relative overflow-hidden border-crimson-500/40 bg-gradient-to-br from-[#1b101b] via-graphite-900 to-graphite-950 shadow-[0_20px_60px_-20px_rgba(255,46,76,0.3)]">
        {/* Atmospheric glows & tactical pattern */}
        <div className="card-art-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-crimson-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-64 w-64 rounded-full bg-purple-500/15 blur-3xl" />
        {/* Corner accent brackets */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 border-t-2 border-l-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-4 w-4 border-t-2 border-r-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-4 w-4 border-b-2 border-l-2 border-crimson-400/80" />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-4 w-4 border-r-2 border-b-2 border-crimson-400/80" />

        <TacticalPanelContent className="relative z-10 flex flex-col gap-6 p-6 sm:p-7">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              {/* Glowing Avatar + Floating Level Pill */}
              <div className="relative shrink-0">
                <div className="rounded-2xl bg-gradient-to-br from-crimson-500 via-purple-500 to-amber-400 p-[2px] shadow-[0_0_24px_rgba(255,46,76,0.35)]">
                  <TwitchAvatar
                    avatarUrl={profile.avatarUrl}
                    displayName={profile.displayName}
                    size="xl"
                    className="rounded-[14px]"
                  />
                </div>
                <span className="absolute -right-2 -bottom-2 rounded-md border border-crimson-400/70 bg-obsidian px-2 py-0.5 font-mono text-[11px] font-black text-crimson-300 shadow-lg">
                  N{profile.level}
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl">
                    {profile.displayName}
                  </h1>
                  {!profile.isProfilePublic ? <Badge variant="default">Privado</Badge> : null}
                  {profile.favoriteAgent ? (
                    <Badge variant="crimson">
                      <Crosshair className="h-3 w-3" />
                      Main {profile.favoriteAgent}
                    </Badge>
                  ) : null}
                  {profile.favoriteRole ? (
                    <Badge variant="rare">{profile.favoriteRole}</Badge>
                  ) : null}
                </div>

                {profile.collectorTitle ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                    « {profile.collectorTitle} »
                  </p>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-purple-300">
                    <Tv className="h-3.5 w-3.5" />@{profile.username}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5" />
                    Coleccionista desde {new Date(profile.joinedAt).toLocaleDateString("es-ES")}
                  </span>
                </div>

                {profile.bio ? (
                  <p className="mt-3 max-w-xl border-l-2 border-crimson-500/60 pl-3 text-sm leading-relaxed text-slate-300">
                    {profile.bio}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="shrink-0">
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
            </div>
          </div>

          {/* Integrated Album Completion Bar */}
          <div className="rounded-xl border border-white/10 bg-obsidian/65 p-3.5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-crimson-400" />
                Progreso del Álbum Principal
              </span>
              <span className="font-mono font-bold text-white">
                {profile.stats.uniqueCardsCount} únicas · {profile.stats.albumCompletionPct}%
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-crimson-600 via-crimson-400 to-amber-300 transition-all"
                style={{ width: `${Math.min(100, profile.stats.albumCompletionPct)}%` }}
              />
            </div>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Top 3 Visual Showcase Cards */}
      {showcaseCards.length > 0 ? (
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm font-black uppercase tracking-[0.2em] text-amber-300">
              <Crown className="h-4 w-4 text-amber-400" />
              Vitrina de Cartas Destacadas ({showcaseCards.length}/3)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {showcaseCards.map((entry) => {
              const rarityStyle = RARITY_VISUALS[entry.card.rarity.code];
              return (
                <div
                  key={entry.card.id}
                  className={cn(
                    "tactical-card-frame holo-sheen group relative flex items-center gap-3.5 overflow-hidden border-2 bg-gradient-to-b from-[#171923] to-[#0e1017] p-3.5 shadow-xl transition-transform duration-200 hover:-translate-y-1",
                    rarityStyle.borderClass,
                  )}
                >
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-0 bg-gradient-to-b",
                      rarityStyle.glowClass,
                    )}
                  />
                  <span
                    className={cn(
                      "pointer-events-none absolute top-1.5 left-1.5 z-20 h-2.5 w-2.5 border-t-2 border-l-2",
                      rarityStyle.cornerBorderClass,
                    )}
                  />
                  <span
                    className={cn(
                      "pointer-events-none absolute right-1.5 bottom-1.5 z-20 h-2.5 w-2.5 border-r-2 border-b-2",
                      rarityStyle.cornerBorderClass,
                    )}
                  />

                  <div className="card-art-grid relative z-10 flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/85 p-1.5">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${entry.card.rarity.colorHex}, transparent 72%)`,
                      }}
                    />
                    <CardArtwork
                      src={entry.card.frontImageUrl}
                      alt={entry.card.name}
                      categoryCode={entry.card.category.code}
                      rarityColorHex={entry.card.rarity.colorHex}
                      sizes="64px"
                      variant="card"
                    />
                  </div>

                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <Badge variant={rarityStyle.badgeVariant} className="px-1.5 py-0 text-[9px]">
                        {entry.card.rarity.name}
                      </Badge>
                      <span
                        className={cn(
                          "font-mono text-[9px] tracking-tighter",
                          rarityStyle.starColorClass,
                        )}
                      >
                        {rarityStyle.stars}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate font-display text-sm font-black uppercase text-white">
                      {entry.card.name}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {entry.card.category.name} · x{entry.quantity}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Color-Coded Tactical KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "Cartas Únicas",
            value: profile.stats.uniqueCardsCount,
            icon: Layers,
            accent: "text-crimson-400",
            border: "border-t-crimson-500/70",
          },
          {
            label: "Cartas Totales",
            value: profile.stats.totalCardsCount,
            icon: Copy,
            accent: "text-sky-400",
            border: "border-t-sky-400/70",
          },
          {
            label: "Legendarias",
            value: profile.stats.legendaryCardsCount,
            icon: Crown,
            accent: "text-amber-300",
            border: "border-t-amber-400/80",
          },
          {
            label: "Packs Abiertos",
            value: profile.stats.packsOpenedCount,
            icon: Package,
            accent: "text-purple-400",
            border: "border-t-purple-400/75",
          },
          {
            label: "Colecciones 100%",
            value: profile.stats.completedCollectionsCount,
            icon: Trophy,
            accent: "text-emerald-400",
            border: "border-t-emerald-400/75",
          },
          {
            label: "Álbum",
            value: `${profile.stats.albumCompletionPct}%`,
            icon: Sparkles,
            accent: "text-rose-300",
            border: "border-t-rose-400/75",
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <TacticalPanel
              key={metric.label}
              className={cn(
                "border-t-2 transition-transform duration-200 hover:-translate-y-0.5",
                metric.border,
              )}
            >
              <TacticalPanelContent className="p-4">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-2xl font-black text-white">{metric.value}</p>
                  <Icon className={cn("h-4 w-4 opacity-85", metric.accent)} />
                </div>
                <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {metric.label}
                </p>
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </div>

      {/* Public Album & Tradeable Duplicates Browser */}
      <PublicAlbumBrowserClient
        ownerUsername={profile.username}
        ownerDisplayName={profile.displayName}
        isOwner={profile.isOwner}
        entries={ownedCards}
      />

      {/* Unlocked Achievements Showcase */}
      <TacticalPanel className="overflow-hidden border-emerald-500/25">
        <TacticalPanelHeader className="flex-row items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
              <Award className="h-5 w-5 text-emerald-400" />
              Logros Desbloqueados
            </h2>
            <p className="text-xs text-slate-400">
              Insignias conseguidas en GUTACREW CARDS | TACTICAL FAN COLLECTION ({achievementPct}%).
            </p>
          </div>
          <Badge variant="uncommon">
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
                  className="group relative flex flex-col justify-between gap-2 overflow-hidden rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/35 via-graphite-900/90 to-obsidian p-3.5 transition-colors hover:border-emerald-400/65"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold uppercase text-white">
                      {ach.name}
                    </p>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">{ach.description}</p>
                </div>
              ))}
            </div>
          )}
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
