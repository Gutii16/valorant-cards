import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { LiveSyncOnFocus } from "@/components/shared/live-sync";
import { requirePageAuth } from "@/modules/auth/application/guards";
import {
  getWalletSnapshotService,
  listWalletTransactionsService,
} from "@/modules/economy/application/economy.service";
import type { WalletSnapshot, WalletTransactionDto } from "@/modules/economy/domain/types";
import type {
  InventoryCardEntry,
  InventoryMovementDto,
} from "@/modules/inventory/domain/types";
import { inventoryRepository } from "@/modules/inventory/infrastructure/inventory.repository";
import { InventoryClient } from "@/modules/inventory/presentation/inventory-client";

type InventoryLoadResult =
  | {
      status: "ok";
      entries: InventoryCardEntry[];
      movements: InventoryMovementDto[];
      wallet: WalletSnapshot;
      walletTransactions: WalletTransactionDto[];
    }
  | { status: "unavailable" };

async function loadInventoryPageData(userId: string): Promise<InventoryLoadResult> {
  try {
    const [entries, movementsRes, wallet, walletTxRes] = await Promise.all([
      inventoryRepository.listOwnedCardsForUser(userId),
      inventoryRepository.listInventoryMovements(userId, 1, 50),
      getWalletSnapshotService(userId),
      listWalletTransactionsService(userId, { page: 1, pageSize: 50 }),
    ]);

    return {
      status: "ok",
      entries,
      movements: movementsRes.items,
      wallet,
      walletTransactions: walletTxRes.items,
    };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function InventoryPage() {
  const auth = await requirePageAuth("/inventory");
  const result = await loadInventoryPageData(auth.user.id);

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Inventario no disponible"
          description="No se pudo consultar PostgreSQL/Supabase para cargar tu inventario."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <LiveSyncOnFocus />
      <InventoryClient
        entries={result.entries}
        movements={result.movements}
        wallet={result.wallet}
        walletTransactions={result.walletTransactions}
      />
    </div>
  );
}
