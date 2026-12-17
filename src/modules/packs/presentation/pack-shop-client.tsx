"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Gift, PackageOpen, Shield, Sparkles } from "lucide-react";
import { ErrorBanner } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import type { WalletSnapshot } from "@/modules/economy/domain/types";
import type { PackCatalogDto } from "@/modules/packs/domain/pack-engine";
import type { PackOpeningResultDto } from "@/modules/packs/infrastructure/packs.repository";

const PackOpeningStage = dynamic(
  () => import("./pack-opening-stage").then((mod) => mod.PackOpeningStage),
  { ssr: false },
);

const PACK_ACCENTS: Record<string, string> = {
  BASIC_PACK: "border-slate-500/35",
  PREMIUM_PACK: "border-sky-500/45",
  SPECIAL_PACK: "border-purple-500/50",
  LEGENDARY_PACK: "border-crimson-500/75 shadow-[0_0_28px_rgba(255,46,76,0.18)]",
  EVENT_PACK: "border-amber-500/55",
};

export function PackShopClient({
  packs,
  initialWallet,
}: {
  packs: PackCatalogDto[];
  initialWallet: WalletSnapshot;
}) {
  const router = useRouter();
  const [wallet, setWallet] = React.useState<WalletSnapshot>(initialWallet);
  const [openingPackId, setOpeningPackId] = React.useState<string | null>(null);
  const [claimingDaily, setClaimingDaily] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeOpening, setActiveOpening] = React.useState<PackOpeningResultDto | null>(null);

  async function handleClaimDaily() {
    if (claimingDaily || !wallet.dailyClaim.canClaim) return;
    setClaimingDaily(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/wallet/daily-claim", {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      const json = (await res.json()) as {
        data?: { creditedAmount: number; balanceAfter: number };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo reclamar el bono diario.");
      }

      setWallet((prev) => ({
        ...prev,
        balance: json.data!.balanceAfter,
        lifetimeEarned: prev.lifetimeEarned + json.data!.creditedAmount,
        dailyClaim: {
          ...prev.dailyClaim,
          canClaim: false,
          nextClaimAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
      }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al reclamar Gutocoins.");
    } finally {
      setClaimingDaily(false);
    }
  }

  async function handleOpenPack(pack: PackCatalogDto) {
    if (openingPackId !== null) return;
    setOpeningPackId(pack.id);
    setError(null);

    try {
      const res = await fetch(`/api/v1/packs/${pack.id}/open`, {
        method: "POST",
        headers: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      const json = (await res.json()) as {
        data?: PackOpeningResultDto;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo abrir el sobre.");
      }

      setWallet((prev) => ({
        ...prev,
        balance: json.data!.balanceAfter,
        lifetimeSpent: prev.lifetimeSpent + json.data!.costPaid,
      }));
      setActiveOpening(json.data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al abrir el sobre.");
    } finally {
      setOpeningPackId(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Economy & Daily Claim Header */}
      <TacticalPanel className="border-crimson-500/35">
        <TacticalPanelContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <Badge variant="crimson">
              <PackageOpen className="h-3 w-3" />
              Arsenal de Sobres
            </Badge>
            <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
              Abrir Sobres Coleccionables
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Cada apertura es atómica, idempotente y se genera en el servidor con RNG criptográfico
              auditable.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-crimson-300">
                Tu Saldo
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xl font-bold text-white">
                <Coins className="h-4 w-4 text-crimson-400" />
                {wallet.balance.toLocaleString("es-ES")} GC
              </p>
            </div>

            <Button
              type="button"
              variant={wallet.dailyClaim.canClaim ? "primary" : "secondary"}
              disabled={!wallet.dailyClaim.canClaim || claimingDaily}
              onClick={handleClaimDaily}
            >
              <Gift className="h-4 w-4" />
              {claimingDaily
                ? "Reclamando..."
                : wallet.dailyClaim.canClaim
                  ? `Bono Diario (+${wallet.dailyClaim.amount} GC)`
                  : "Bono Diario Reclamado"}
            </Button>

            <Button asChild variant="outline" size="md">
              <Link href="/inventory">
                <Shield className="h-4 w-4" />
                Inventario
              </Link>
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {error ? <ErrorBanner message={error} /> : null}

      {/* Booster Pack Cards Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {packs.map((pack) => {
          const canAfford = wallet.balance >= pack.costGutocoins;
          const isOpening = openingPackId === pack.id;
          const disabled =
            !pack.isAvailableNow || !canAfford || openingPackId !== null;

          return (
            <TacticalPanel
              key={pack.id}
              className={cn(
                "flex flex-col justify-between transition-all",
                PACK_ACCENTS[pack.packType] ?? "border-white/15",
              )}
            >
              <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default">{pack.cardsCount} cartas</Badge>
                    {pack.guaranteedMinRarity && pack.guaranteedSlots > 0 ? (
                      <Badge variant="crimson">
                        <Sparkles className="h-3 w-3" />
                        {pack.guaranteedSlots}x {pack.guaranteedMinRarity.name}+
                      </Badge>
                    ) : null}
                  </div>

                  {/* Pack Artwork Emblem */}
                  <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-graphite-800 via-obsidian to-graphite-950">
                    <div className="tactical-clip flex h-20 w-20 items-center justify-center border border-crimson-500/45 bg-graphite-900 shadow-[0_0_30px_rgba(225,29,72,0.25)]">
                      <PackageOpen className="h-9 w-9 text-crimson-400" />
                    </div>
                  </div>

                  <div>
                    <h2 className="font-display text-xl font-black uppercase tracking-wide text-white">
                      {pack.name}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                      {pack.description}
                    </p>
                  </div>

                  {/* Server-authoritative drop probabilities */}
                  <div className="flex flex-col gap-2 rounded-lg border border-white/8 bg-obsidian/70 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                      Probabilidades configuradas
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {pack.probabilities.map((prob) => (
                        <span
                          key={prob.rarityId}
                          className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-200"
                          style={{ borderColor: `${prob.colorHex}55` }}
                        >
                          {prob.name}: <strong>{prob.probabilityPct}%</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div className="flex items-center gap-1.5 font-mono text-lg font-bold text-white">
                    <Coins className="h-4 w-4 text-crimson-400" />
                    {pack.costGutocoins === 0
                      ? "GRATIS"
                      : `${pack.costGutocoins.toLocaleString("es-ES")} GC`}
                  </div>

                  <Button
                    type="button"
                    size="md"
                    disabled={disabled}
                    onClick={() => handleOpenPack(pack)}
                  >
                    {isOpening
                      ? "Abriendo..."
                      : !pack.isAvailableNow
                        ? "No disponible"
                        : !canAfford
                          ? "Saldo insuficiente"
                          : "Abrir Sobre"}
                  </Button>
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </div>

      {activeOpening ? (
        <PackOpeningStage opening={activeOpening} onClose={() => setActiveOpening(null)} />
      ) : null}
    </div>
  );
}
