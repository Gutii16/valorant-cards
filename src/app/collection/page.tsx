import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Crown, Database, Gift, Layers, Lock, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { EmptyState } from "@/components/feedback/states";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { listPublicCollectionsService } from "@/modules/collections/application/collections.service";
import type { CollectionOverview } from "@/modules/collections/domain/types";

type CollectionsLoadResult =
  | { status: "ok"; collections: CollectionOverview[]; isAuthenticated: boolean }
  | { status: "unavailable" };

async function loadCollections(): Promise<CollectionsLoadResult> {
  const auth = await getCurrentAuthContext();
  try {
    const collections = await listPublicCollectionsService(auth?.user.id ?? null);
    return { status: "ok", collections, isAuthenticated: Boolean(auth) };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function CollectionsPage() {
  const result = await loadCollections();

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <Badge variant="crimson">Catálogo Oficial GutaCrew</Badge>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
            Colecciones y Temporadas
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Explora todas las colecciones activas de cartas tácticas, su distribución de rarezas y
            tu progreso de completado.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/album">
            <BookOpen className="h-4 w-4" />
            Abrir mi Álbum
          </Link>
        </Button>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/10 via-crimson-500/8 to-graphite-900/90 px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-300/45 bg-amber-500/15 text-amber-300">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <p className="flex flex-wrap items-center gap-2 font-display text-sm font-black uppercase tracking-wide text-white">
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              Premio Especial por Completar el 100% del Álbum
              <Badge variant="legendary" className="text-[10px]">
                Se publicará pronto
              </Badge>
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Completa todas las cartas históricas de GUTACREW CARDS para optar a un premio
              exclusivo de <strong>@gutaardo16_</strong> que se anunciará próximamente en directo.
            </p>
          </div>
        </div>
      </div>

      {result.status === "unavailable" ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Base de datos no conectada"
          description="Ejecuta las migraciones SQL y el seed inicial (npm run db:migrate && npm run db:seed) contra PostgreSQL o Supabase para visualizar el catálogo de colecciones."
        />
      ) : result.collections.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="Aún no hay colecciones activas"
          description="El administrador puede crear colecciones y asignar cartas desde el panel /admin o ejecutando el seed inicial."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {result.collections.map((col) => (
            <TacticalPanel
              key={col.id}
              className="group border-white/12 transition-all duration-300 hover:-translate-y-1.5 hover:border-crimson-500/55 hover:shadow-[0_18px_42px_rgba(255,46,76,0.16)]"
            >
              <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-5">
                <div className="flex flex-col gap-3.5">
                  {col.coverImageUrl ? (
                    <Link
                      href={`/collection/${col.slug}`}
                      className="relative block h-40 w-full overflow-hidden rounded-xl border border-white/12 bg-obsidian"
                    >
                      <Image
                        src={col.coverImageUrl}
                        alt={col.name}
                        fill
                        unoptimized={col.coverImageUrl.startsWith("https://media.valorant-api.com/")}
                        sizes="(max-width: 768px) 92vw, (max-width: 1024px) 46vw, 31vw"
                        className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
                      />
                      {/* Subtle animated light sheen sweep on hover */}
                      <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-obsidian/95 via-obsidian/45 to-transparent" />
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <Badge variant="crimson" className="text-[10px]">
                          {col.season}
                        </Badge>
                        <Badge variant="default" className="bg-obsidian/80 text-[10px] backdrop-blur-sm">
                          {col.countsForMainAlbum ? "Álbum Principal" : "Edición Especial"}
                        </Badge>
                      </div>
                      <span className="absolute right-2 bottom-2 rounded-md bg-obsidian/85 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-100 ring-1 ring-white/15 backdrop-blur-sm transition-colors group-hover:ring-crimson-400/50">
                        {col.totalCards} cartas
                      </span>
                    </Link>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="crimson">{col.season}</Badge>
                        <Badge variant="default">
                          {col.countsForMainAlbum ? "Álbum Principal" : "Edición Especial"}
                        </Badge>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-300">
                        {col.totalCards} cartas
                      </span>
                    </div>
                  )}

                  <div>
                    <h2 className="font-display text-xl font-black uppercase leading-tight tracking-wide text-white transition-colors group-hover:text-crimson-300">
                      {col.name}
                    </h2>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-400">
                      {col.description}
                    </p>
                  </div>

                  {/* Rarity distribution strip */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { code: "COMMON", label: "Común", variant: "common" },
                        { code: "UNCOMMON", label: "Poco Común", variant: "uncommon" },
                        { code: "RARE", label: "Rara", variant: "rare" },
                        { code: "EPIC", label: "Épica", variant: "epic" },
                        { code: "LEGENDARY", label: "Legendaria", variant: "legendary" },
                      ] as const
                    ).map((tier) =>
                      col.rarityCounts[tier.code] > 0 ? (
                        <Badge key={tier.code} variant={tier.variant} className="px-2 py-0.5 text-[10px]">
                          {tier.label}: {col.rarityCounts[tier.code]}
                        </Badge>
                      ) : null,
                    )}
                  </div>

                </div>

                <div className="mt-auto flex flex-col gap-4">
                  {result.isAuthenticated && col.completionPct !== null ? (
                    <div className="rounded-lg border border-white/10 bg-obsidian/70 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                          <Sparkles className="h-3.5 w-3.5 text-crimson-400" />
                          Tu progreso
                        </span>
                        <span className="font-mono font-bold text-white">
                          {col.discoveredCount} / {col.totalCards} ({col.completionPct}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-crimson-600 to-crimson-400 transition-all"
                          style={{ width: `${col.completionPct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                    <Button asChild size="sm">
                      <Link href={`/collection/${col.slug}`}>
                        Ver cartas
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/album?collection=${encodeURIComponent(col.slug)}`}>
                        <BookOpen className="h-3.5 w-3.5" />
                        Abrir en Álbum
                      </Link>
                    </Button>
                  </div>
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ))}

          {/* Locked Teaser Collection: TOP SECRET Community Special Edition */}
          <TacticalPanel className="group relative overflow-hidden border-dashed border-crimson-500/45 bg-gradient-to-b from-crimson-950/20 via-graphite-900 to-graphite-950 md:col-span-2 lg:col-span-3">
            <TacticalPanelContent className="flex h-full flex-col justify-between gap-6 p-6">
              <div className="flex flex-col gap-4">
                <div className="relative h-48 w-full overflow-hidden rounded-xl border border-crimson-500/35 bg-obsidian sm:h-52">
                  <Image
                    src="/collections/cover-top-secret.jpg"
                    alt="Edición Especial Comunidad — TOP SECRET"
                    fill
                    sizes="(max-width: 768px) 92vw, 90vw"
                    className="object-cover object-center opacity-75 saturate-75 transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/45 to-obsidian/20" />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-2">
                    <Badge variant="crimson" className="border-crimson-400/70 bg-crimson-600/30 text-crimson-200">
                      <Lock className="h-3 w-3" />
                      TOP SECRET
                    </Badge>
                    <Badge variant="legendary" className="bg-obsidian/85 backdrop-blur-sm">
                      Edición Especial Comunidad
                    </Badge>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-crimson-500/45 bg-obsidian/80 px-6 py-3.5 text-center shadow-[0_0_40px_rgba(255,46,76,0.3)] backdrop-blur-md">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-crimson-400/50 bg-crimson-500/15 text-crimson-300">
                        <Lock className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-black uppercase tracking-[0.26em] text-crimson-300">
                        EXPEDIENTE CLASIFICADO
                      </span>
                    </div>
                  </div>
                  <span className="absolute right-2.5 bottom-2.5 rounded-md bg-obsidian/85 px-2.5 py-0.5 font-mono text-[11px] font-bold text-crimson-200 ring-1 ring-crimson-500/40 backdrop-blur-sm">
                    ??? cartas
                  </span>
                </div>

                <div>
                  <h2 className="flex flex-wrap items-center gap-2.5 font-display text-2xl font-black uppercase tracking-wide text-white">
                    <span>Edición Especial GutaCrew — TOP SECRET</span>
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">
                    Colección especial de cartas creadas exclusivamente para la comunidad de{" "}
                    <strong className="text-slate-200">@gutaardo16_</strong>. Archivo bloqueado y
                    clasificado por el momento — se desvelará próximamente en directo.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <span className="inline-flex items-center gap-2 rounded-md border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-crimson-200">
                  <Lock className="h-3.5 w-3.5" />
                  Bloqueada · Próximamente
                </span>
                <span className="font-mono text-xs text-slate-500">
                  No afecta al % del Álbum Principal
                </span>
              </div>
            </TacticalPanelContent>
          </TacticalPanel>
        </div>
      )}
    </div>
  );
}
