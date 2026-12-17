import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { LiveSyncOnFocus } from "@/components/shared/live-sync";
import { requirePageAuth } from "@/modules/auth/application/guards";
import type { CollectionOverview, CollectionSlotItem } from "@/modules/collections/domain/types";
import { collectionsRepository } from "@/modules/collections/infrastructure/collections.repository";
import { AlbumBinderClient } from "@/modules/collections/presentation/album-binder-client";

type AlbumLoadResult =
  | { status: "ok"; collections: CollectionOverview[]; slots: CollectionSlotItem[] }
  | { status: "unavailable" };

async function loadAlbumForUser(userId: string): Promise<AlbumLoadResult> {
  try {
    const data = await collectionsRepository.listCollectionsWithSlots(userId);
    return { status: "ok", ...data };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function AlbumPage({
  searchParams,
}: {
  searchParams: Promise<{ collection?: string }>;
}) {
  const auth = await requirePageAuth("/album");
  const sp = await searchParams;
  const result = await loadAlbumForUser(auth.user.id);

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="No se pudo cargar tu álbum"
          description="Verifica que PostgreSQL/Supabase esté conectado y que las migraciones y el seed hayan sido aplicados."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <LiveSyncOnFocus />
      <AlbumBinderClient
        ownerName={auth.user.displayName}
        collections={result.collections}
        allSlots={result.slots}
        initialCollection={sp.collection || "all"}
      />
    </div>
  );
}
