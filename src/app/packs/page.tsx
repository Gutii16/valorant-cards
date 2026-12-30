import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { DailyMissionsPanel } from "@/components/shared/daily-missions-panel";
import { LiveSyncOnFocus } from "@/components/shared/live-sync";
import { requirePageAuth } from "@/modules/auth/application/guards";
import { getWalletSnapshotService } from "@/modules/economy/application/economy.service";
import type { WalletSnapshot } from "@/modules/economy/domain/types";
import {
  computeDailyMissionsForUser,
  type AllMissionsBonusDto,
  type DailyMissionDto,
} from "@/modules/missions/application/daily-missions.service";
import {
  getUserFreePackAndVouchersService,
  listAvailablePacksService,
} from "@/modules/packs/application/packs.service";
import type { PackCatalogDto, PityStatusDto } from "@/modules/packs/domain/pack-engine";
import type {
  FreePackCooldownDto,
  PackVoucherDto,
  WatchTimeGateDto,
} from "@/modules/packs/infrastructure/packs.repository";
import { PackShopClient } from "@/modules/packs/presentation/pack-shop-client";

type PacksLoadResult =
  | {
      status: "ok";
      packs: PackCatalogDto[];
      wallet: WalletSnapshot;
      freePack: FreePackCooldownDto;
      vouchers: PackVoucherDto[];
      pity: PityStatusDto;
      watchTime: WatchTimeGateDto;
      missions: DailyMissionDto[];
      allMissionsBonus: AllMissionsBonusDto;
    }
  | { status: "unavailable" };

async function loadPacksPageData(userId: string): Promise<PacksLoadResult> {
  try {
    const [packs, wallet, perks, missionsData] = await Promise.all([
      listAvailablePacksService(),
      getWalletSnapshotService(userId),
      getUserFreePackAndVouchersService(userId),
      computeDailyMissionsForUser(userId),
    ]);
    return {
      status: "ok",
      packs,
      wallet,
      freePack: perks.freePack,
      vouchers: perks.vouchers,
      pity: perks.pity,
      watchTime: perks.watchTime,
      missions: missionsData.missions,
      allMissionsBonus: missionsData.allMissionsBonus,
    };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function PacksPage() {
  const auth = await requirePageAuth("/packs");
  const result = await loadPacksPageData(auth.user.id);

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Servicio de packs no disponible"
          description="Conecta PostgreSQL/Supabase y ejecuta las migraciones y seed para abrir packs."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <LiveSyncOnFocus />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="min-w-0">
          <PackShopClient
            packs={result.packs}
            initialWallet={result.wallet}
            initialFreePack={result.freePack}
            initialVouchers={result.vouchers}
            initialPity={result.pity}
            initialWatchTime={result.watchTime}
          />
        </div>
        <aside className="xl:sticky xl:top-20">
          <DailyMissionsPanel
            variant="sidebar"
            initialMissions={result.missions}
            initialAllMissionsBonus={result.allMissionsBonus}
          />
        </aside>
      </div>
    </div>
  );
}
