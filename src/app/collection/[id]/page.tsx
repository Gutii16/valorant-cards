import Link from "next/link";
import { ArrowLeft, BookOpen, Database, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { EmptyState } from "@/components/feedback/states";
import { NotFoundError } from "@/lib/http/errors";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { getCollectionDetailService } from "@/modules/collections/application/collections.service";
import type { CollectionDetailDto } from "@/modules/collections/domain/types";
import { CollectionDetailClient } from "@/modules/collections/presentation/collection-detail-client";

type DetailResult =
  | { status: "ok"; detail: CollectionDetailDto }
  | { status: "not_found" }
  | { status: "unavailable" };

async function loadCollectionDetail(idOrSlug: string): Promise<DetailResult> {
  const auth = await getCurrentAuthContext();
  try {
    const detail = await getCollectionDetailService(idOrSlug, auth?.user.id ?? null);
    return { status: "ok", detail };
  } catch (error) {
    if (error instanceof NotFoundError) {
      return { status: "not_found" };
    }
    return { status: "unavailable" };
  }
}

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await loadCollectionDetail(id);

  if (result.status === "not_found") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="Colección no encontrada"
          description={`No existe una colección activa identificada por "${id}".`}
          action={
            <Button asChild variant="secondary">
              <Link href="/collection">Volver a Colecciones</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Base de datos no conectada"
          description="No se pudo consultar la colección porque PostgreSQL/Supabase no está disponible."
          action={
            <Button asChild variant="secondary">
              <Link href="/collection">Volver a Colecciones</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { collection, slots } = result.detail;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/collection">
            <ArrowLeft className="h-4 w-4" />
            Todas las colecciones
          </Link>
        </Button>
        <Button asChild size="sm">
          <Link href={`/album?collection=${encodeURIComponent(collection.slug)}`}>
            <BookOpen className="h-4 w-4" />
            Abrir en mi Álbum
          </Link>
        </Button>
      </div>

      <TacticalPanel className="border-crimson-500/30">
        <TacticalPanelContent className="flex flex-col gap-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="crimson">{collection.season}</Badge>
            <Badge variant="default">
              {collection.countsForMainAlbum ? "Álbum Principal" : "Edición Especial"}
            </Badge>
            <Badge variant="default">{collection.totalCards} cartas numeradas</Badge>
          </div>

          <div>
            <h1 className="font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
              {collection.name}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
              {collection.description}
            </p>
          </div>

          {collection.completionPct !== null ? (
            <div className="max-w-md rounded-lg border border-white/10 bg-obsidian/70 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Tu progreso en esta colección</span>
                <span className="font-mono font-bold text-white">
                  {collection.discoveredCount} / {collection.totalCards} ({collection.completionPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-crimson-600 to-crimson-400"
                  style={{ width: `${collection.completionPct}%` }}
                />
              </div>
            </div>
          ) : null}
        </TacticalPanelContent>
      </TacticalPanel>

      <CollectionDetailClient slots={slots} />
    </div>
  );
}
