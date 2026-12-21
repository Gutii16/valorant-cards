import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { requirePageAuth } from "@/modules/auth/application/guards";
import { getCardDetailService, listCatalogCardsService } from "@/modules/cards/application/cards.service";
import type { CardCatalogItem } from "@/modules/cards/domain/types";
import type { InventoryCardEntry } from "@/modules/inventory/domain/types";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";
import { listUserTradesService } from "@/modules/trades/application/trades.service";
import type { TradeDto } from "@/modules/trades/domain/validation";
import { TradesClient } from "@/modules/trades/presentation/trades-client";

type TradesLoadResult =
  | {
      status: "ok";
      trades: TradeDto[];
      ownedCards: InventoryCardEntry[];
      catalogCards: CardCatalogItem[];
    }
  | { status: "unavailable" };

async function loadTradesData(userId: string, requestedCardId?: string): Promise<TradesLoadResult> {
  try {
    const [trades, ownedCards, catalogRes, requestedCard] = await Promise.all([
      listUserTradesService(userId, {}),
      inventoryRepository.listOwnedCardsForUser(userId),
      listCatalogCardsService({ page: 1, pageSize: 100, sort: "name", order: "asc" }),
      requestedCardId ? getCardDetailService(requestedCardId).catch(() => null) : Promise.resolve(null),
    ]);

    const catalogCards =
      requestedCard && !catalogRes.items.some((c) => c.id === requestedCard.id)
        ? [requestedCard, ...catalogRes.items]
        : catalogRes.items;

    return {
      status: "ok",
      trades,
      ownedCards,
      catalogCards,
    };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function TradesPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; want?: string; wantName?: string }>;
}) {
  const [auth, sp] = await Promise.all([requirePageAuth("/trades"), searchParams]);
  const wantId = sp.want?.trim() || undefined;
  const result = await loadTradesData(auth.user.id, wantId);

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Sistema de intercambios no disponible"
          description="Conecta PostgreSQL/Supabase para consultar y gestionar tus intercambios P2P."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <TradesClient
        initialTrades={result.trades}
        ownedCards={result.ownedCards}
        catalogCards={result.catalogCards}
        initialRecipient={sp.to?.trim() || undefined}
        initialRequestedCardId={sp.want?.trim() || undefined}
        initialRequestedCardName={sp.wantName?.trim() || undefined}
      />
    </div>
  );
}
