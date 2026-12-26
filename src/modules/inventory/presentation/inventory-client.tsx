"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Copy, History, Lock, PackageOpen, Recycle, Search, Shield, Sparkles } from "lucide-react";
import { CATEGORY_VISUALS } from "@/components/cards/card-visuals";
import { CollectibleCard } from "@/components/cards/collectible-card";

const CardInspectModal = dynamic(
  () => import("@/components/cards/card-inspect-modal").then((mod) => mod.CardInspectModal),
  { ssr: false },
);
import { EmptyState, ErrorBanner } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import {
  CARD_CATEGORIES,
  RARITY_CODES,
  type CardCategoryCode,
  type RarityCode,
} from "@/modules/cards/domain/rarities";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";
import type { WalletSnapshot, WalletTransactionDto } from "@/modules/economy/domain/types";
import {
  getRecyclableDuplicatesCount,
  queryInventoryEntries,
  RECYCLE_VALUE_BY_RARITY,
  type InventoryCardEntry,
  type InventoryMovementDto,
  type InventoryQuery,
} from "@/modules/inventory/domain/types";

const RARITY_LABELS_ES: Record<RarityCode, string> = {
  COMMON: "Común",
  UNCOMMON: "Poco Común",
  RARE: "Rara",
  EPIC: "Épica",
  LEGENDARY: "Legendaria",
};

const MOVEMENT_LABELS: Record<string, string> = {
  PACK_OPEN: "Apertura de pack",
  DUPLICATE_RECYCLE: "Reciclaje de Duplicado",
  TRADE_IN: "Intercambio Recibido",
  TRADE_OUT: "Intercambio Entregado",
  EVENT_REWARD: "Recompensa de Evento",
  CRAFT_CONSUME: "Fusión de Repetidas (-)",
  CRAFT_REWARD: "Carta Forjada (+)",
  ADMIN_GRANT: "Entrega Administrativa",
  ADMIN_REVOKE: "Retirada Administrativa",
};

const WALLET_TX_LABELS: Record<string, string> = {
  WELCOME_BONUS: "Bono de Bienvenida",
  DAILY_BONUS: "Bono Diario",
  PACK_PURCHASE: "Compra de pack",
  DUPLICATE_RECYCLE: "Reciclaje de Duplicados (+)",
  ACHIEVEMENT_REWARD: "Logro Desbloqueado",
  EVENT_REWARD: "Evento Comunitario",
  TWITCH_REWARD: "Recompensa Twitch",
  ADMIN_CREDIT: "Ajuste Admin (+)",
  ADMIN_DEBIT: "Ajuste Admin (-)",
};

export function InventoryClient({
  entries,
  movements,
  wallet,
  walletTransactions,
}: {
  entries: InventoryCardEntry[];
  movements: InventoryMovementDto[];
  wallet: WalletSnapshot;
  walletTransactions: WalletTransactionDto[];
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"cards" | "acquisitions" | "wallet">("cards");
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<CardCategoryCode | "">("");
  const [rarity, setRarity] = React.useState<RarityCode | "">("");
  const [duplicatesOnly, setDuplicatesOnly] = React.useState(false);
  const [sort, setSort] = React.useState<InventoryQuery["sort"]>("acquired_at");
  const [order, setOrder] = React.useState<InventoryQuery["order"]>("desc");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<CollectionSlotItem | null>(null);
  const [recyclingKey, setRecyclingKey] = React.useState<string | null>(null);
  const [confirmAllAll, setConfirmAllAll] = React.useState(false);
  const [craftingRarity, setCraftingRarity] = React.useState<string | null>(null);

  const craftCountsByRarity = React.useMemo(() => {
    const counts: Record<"COMMON" | "UNCOMMON" | "RARE" | "EPIC", number> = {
      COMMON: 0,
      UNCOMMON: 0,
      RARE: 0,
      EPIC: 0,
    };
    for (const entry of entries) {
      const code = entry.card.rarity.code;
      if (code === "COMMON" || code === "UNCOMMON" || code === "RARE" || code === "EPIC") {
        counts[code] += getRecyclableDuplicatesCount(entry);
      }
    }
    return counts;
  }, [entries]);

  async function runCraft(sourceRarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC") {
    setCraftingRarity(sourceRarity);
    setRecycleError(null);
    setRecycleNotice(null);
    try {
      const res = await fetch("/api/v1/inventory/craft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceRarity }),
      });
      const json = (await res.json()) as {
        data?: {
          forgedCard: { name: string; rarityName: string; categoryName: string };
          wasNewDiscovery: boolean;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo completar la fusión.");
      }
      const newTag = json.data.wasNewDiscovery ? " · ¡NUEVA EN TU ÁLBUM!" : "";
      setRecycleNotice(
        `⚡ ¡Fusión completada! Has forjado ${json.data.forgedCard.name} (${json.data.forgedCard.rarityName} · ${json.data.forgedCard.categoryName})${newTag}`,
      );
      router.refresh();
    } catch (err) {
      setRecycleError(err instanceof Error ? err.message : "Error inesperado al fusionar.");
    } finally {
      setCraftingRarity(null);
    }
  }
  const [recycleNotice, setRecycleNotice] = React.useState<string | null>(null);
  const [recycleError, setRecycleError] = React.useState<string | null>(null);

  const recycleSummary = React.useMemo(() => {
    let safeCopies = 0;
    let safeCoins = 0;
    let allCopies = 0;
    let allCoins = 0;
    for (const entry of entries) {
      const recyclable = getRecyclableDuplicatesCount(entry);
      if (recyclable <= 0) continue;
      const unit = RECYCLE_VALUE_BY_RARITY[entry.card.rarity.code] ?? 10;
      allCopies += recyclable;
      allCoins += recyclable * unit;
      if (entry.card.rarity.code !== "EPIC" && entry.card.rarity.code !== "LEGENDARY") {
        safeCopies += recyclable;
        safeCoins += recyclable * unit;
      }
    }
    return { safeCopies, safeCoins, allCopies, allCoins };
  }, [entries]);

  async function runRecycle(
    key: string,
    payload:
      | { mode: "single"; cardId: string; quantity: number }
      | { mode: "all_duplicates"; includeEpicAndLegendary: boolean },
  ) {
    if (recyclingKey) return;
    setRecyclingKey(key);
    setRecycleError(null);
    setRecycleNotice(null);
    setConfirmAllAll(false);

    try {
      const res = await fetch("/api/v1/inventory/recycle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: { recycledCopies: number; creditedGutocoins: number; balanceAfter: number };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "No se pudo completar la operación.");
      }

      setRecycleNotice(
        `Has reciclado ${json.data.recycledCopies} duplicado(s) por +${json.data.creditedGutocoins.toLocaleString("es-ES")} GC (nuevo saldo: ${json.data.balanceAfter.toLocaleString("es-ES")} GC).`,
      );
      router.refresh();
    } catch (err) {
      setRecycleError(err instanceof Error ? err.message : "Error al vender/reciclar cartas.");
    } finally {
      setRecyclingKey(null);
    }
  }

  const result = React.useMemo(
    () =>
      queryInventoryEntries(entries, {
        category: category || undefined,
        rarity: rarity || undefined,
        duplicatesOnly,
        q: search || undefined,
        sort,
        order,
        page,
        pageSize: 36,
      }),
    [entries, category, rarity, duplicatesOnly, search, sort, order, page],
  );

  return (
    <div className="flex flex-col gap-8">
      {/* Header & KPI Strip */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <Badge variant="crimson">
            <Shield className="h-3 w-3" />
            Inventario Verificado en Servidor
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
            Mi Inventario y Economía
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Consulta tus cartas únicas, duplicados disponibles para intercambio e historial
            inmutable de adquisiciones y GutoCredits.
          </p>
        </div>
        <Button asChild>
          <Link href="/packs">
            <PackageOpen className="h-4 w-4" />
            Abrir Packs
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <TacticalPanel>
          <TacticalPanelContent className="p-4">
            <p className="font-mono text-2xl font-bold text-white">
              {result.summary.uniqueCardsCount}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cartas Únicas
            </p>
          </TacticalPanelContent>
        </TacticalPanel>
        <TacticalPanel>
          <TacticalPanelContent className="p-4">
            <p className="font-mono text-2xl font-bold text-white">
              {result.summary.totalCopiesCount}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Copias Totales
            </p>
          </TacticalPanelContent>
        </TacticalPanel>
        <TacticalPanel>
          <TacticalPanelContent className="p-4">
            <p className="flex items-center gap-1.5 font-mono text-2xl font-bold text-crimson-300">
              <Copy className="h-4 w-4 text-crimson-400" />
              {result.summary.duplicatesCount}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Duplicados
            </p>
          </TacticalPanelContent>
        </TacticalPanel>
        <TacticalPanel>
          <TacticalPanelContent className="p-4">
            <p className="flex items-center gap-1.5 font-mono text-2xl font-bold text-slate-300">
              <Lock className="h-4 w-4 text-slate-400" />
              {result.summary.lockedCopiesCount}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              En Intercambio
            </p>
          </TacticalPanelContent>
        </TacticalPanel>
        <TacticalPanel className="border-crimson-500/35 bg-crimson-500/5">
          <TacticalPanelContent className="p-4">
            <p className="flex items-center gap-1.5 font-mono text-2xl font-bold text-white">
              <Coins className="h-4 w-4 text-crimson-400" />
              {wallet.balance.toLocaleString("es-ES")}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-crimson-300">
              GutoCredits
            </p>
          </TacticalPanelContent>
        </TacticalPanel>
      </div>

      {recycleError ? <ErrorBanner message={recycleError} /> : null}
      {recycleNotice ? (
        <div className="rounded-lg border border-emerald-500/45 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {recycleNotice}
        </div>
      ) : null}

      {/* Duplicate Craft / Fusion Bar */}
      <TacticalPanel className="border-purple-500/35 bg-graphite-900/80">
        <TacticalPanelContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-purple-400/40 bg-purple-500/15 text-purple-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Fusión / Crafteo de Repetidas (5 → 1 Superior)
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Sacrifica 5 copias repetidas libres del mismo rango para forjar 1 carta aleatoria de
                la siguiente rareza (nunca pierdes tu copia del álbum).
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { src: "COMMON", label: "5 Comunes → 1 Poco Común", accent: "text-emerald-300" },
                { src: "UNCOMMON", label: "5 Poco Común → 1 Rara", accent: "text-sky-300" },
                { src: "RARE", label: "5 Raras → 1 Épica", accent: "text-purple-300" },
                { src: "EPIC", label: "5 Épicas → 1 Legendaria", accent: "text-amber-300" },
              ] as const
            ).map((recipe) => {
              const available = craftCountsByRarity[recipe.src];
              const ready = available >= 5;
              return (
                <Button
                  key={recipe.src}
                  type="button"
                  size="sm"
                  variant={ready ? "primary" : "secondary"}
                  disabled={!ready || craftingRarity !== null}
                  onClick={() => void runCraft(recipe.src)}
                  className="justify-between"
                >
                  <span className="truncate text-[11px]">
                    {craftingRarity === recipe.src ? "Forjando..." : recipe.label}
                  </span>
                  <span className={cn("ml-2 font-mono text-[10px]", ready ? "text-white" : recipe.accent)}>
                    {available}/5
                  </span>
                </Button>
              );
            })}
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Duplicate Recycle Bar */}
      <TacticalPanel className="border-amber-500/30 bg-graphite-900/80">
        <TacticalPanelContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/10 text-amber-300">
              <Recycle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Reciclaje de Duplicados → GutoCredits
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Nunca pierdes tu copia del álbum ni cartas bloqueadas en intercambios. Valores:{" "}
                <span className="font-mono text-slate-300">
                  Común +10 · Poco Común +25 · Rara +50 · Épica +120 · Legendaria +300 GC
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={recycleSummary.safeCopies === 0 || recyclingKey !== null}
              onClick={() =>
                runRecycle("all-safe", { mode: "all_duplicates", includeEpicAndLegendary: false })
              }
            >
              <Recycle className="h-3.5 w-3.5" />
              {recyclingKey === "all-safe"
                ? "Reciclando..."
                : recycleSummary.safeCopies > 0
                  ? `Comunes–Raras (${recycleSummary.safeCopies} → +${recycleSummary.safeCoins} GC)`
                  : "Sin Comunes–Raras duplicadas"}
            </Button>

            {recycleSummary.allCopies > recycleSummary.safeCopies ? (
              confirmAllAll ? (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={recyclingKey !== null}
                  onClick={() =>
                    runRecycle("all-including-high", {
                      mode: "all_duplicates",
                      includeEpicAndLegendary: true,
                    })
                  }
                >
                  Confirmar TODOS ({recycleSummary.allCopies} → +{recycleSummary.allCoins} GC)
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={recyclingKey !== null}
                  onClick={() => setConfirmAllAll(true)}
                >
                  Reciclar Todos (+{recycleSummary.allCoins} GC)
                </Button>
              )
            ) : null}
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "cards", label: `Mis Cartas (${entries.length})`, icon: Shield },
          { id: "acquisitions", label: `Adquisiciones (${movements.length})`, icon: History },
          { id: "wallet", label: `Ledger GutoCredits (${walletTransactions.length})`, icon: Coins },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={cn(
                "flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                active
                  ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                  : "border-white/10 bg-graphite-900/60 text-slate-400 hover:border-white/25 hover:text-white",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Owned Cards */}
      {tab === "cards" ? (
        <div className="flex flex-col gap-6">
          <div className="grid gap-3 rounded-xl border border-white/10 bg-graphite-900/80 p-4 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar en mi inventario..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Categoría"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CardCategoryCode | "");
                setPage(1);
              }}
              className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white md:col-span-2"
            >
              <option value="">Todas las categorías</option>
              {CARD_CATEGORIES.map((code) => (
                <option key={code} value={code}>
                  {CATEGORY_VISUALS[code].shortLabel}
                </option>
              ))}
            </select>

            <select
              aria-label="Rareza"
              value={rarity}
              onChange={(e) => {
                setRarity(e.target.value as RarityCode | "");
                setPage(1);
              }}
              className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white md:col-span-2"
            >
              <option value="">Todas las rarezas</option>
              {RARITY_CODES.map((code) => (
                <option key={code} value={code}>
                  {RARITY_LABELS_ES[code]}
                </option>
              ))}
            </select>

            <div className="flex gap-2 md:col-span-4">
              <select
                aria-label="Ordenar por"
                value={sort}
                onChange={(e) => setSort(e.target.value as InventoryQuery["sort"])}
                className="h-10 flex-1 rounded-md border border-white/15 bg-obsidian/80 px-2.5 text-sm text-white"
              >
                <option value="acquired_at">Orden: Obtención</option>
                <option value="quantity">Orden: Cantidad</option>
                <option value="rarity">Orden: Rareza</option>
                <option value="name">Orden: Nombre</option>
                <option value="category">Orden: Categoría</option>
              </select>
              <Button
                type="button"
                size="md"
                variant="secondary"
                onClick={() => setOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
                className="font-mono text-xs"
              >
                {order.toUpperCase()}
              </Button>
              <Button
                type="button"
                size="md"
                variant={duplicatesOnly ? "primary" : "outline"}
                onClick={() => {
                  setDuplicatesOnly((prev) => !prev);
                  setPage(1);
                }}
                className="text-xs"
              >
                Duplicados
              </Button>
            </div>
          </div>

          {result.items.length === 0 ? (
            <EmptyState
              title="Sin cartas en esta vista"
              description={
                entries.length === 0
                  ? "Todavía no tienes cartas en tu inventario. Reclama tu bono diario y abre tu primer pack."
                  : "Ninguna carta coincide con los filtros actuales."
              }
              action={
                entries.length === 0 ? (
                  <Button asChild>
                    <Link href="/packs">Ir a Packs</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {result.items.map((item) => {
                const recyclable = getRecyclableDuplicatesCount(item);
                const unitCoins = RECYCLE_VALUE_BY_RARITY[item.card.rarity.code] ?? 10;
                const isRecyclingCard = recyclingKey === item.card.id;

                return (
                  <div key={item.card.id} className="flex flex-col gap-2">
                    <CollectibleCard
                      card={item.card}
                      quantity={item.quantity}
                      onSelect={() =>
                        setSelected({
                          slotNumber: 0,
                          collectionId: "inventory",
                          collectionSlug: "inventory",
                          collectionName: `Inventario (${item.card.season})`,
                          card: item.card,
                          discovered: true,
                          quantity: item.quantity,
                          duplicates: item.duplicates,
                          firstAcquiredAt: item.firstAcquiredAt,
                        })
                      }
                    />
                    {recyclable > 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={recyclingKey !== null}
                        onClick={() =>
                          runRecycle(item.card.id, {
                            mode: "single",
                            cardId: item.card.id,
                            quantity: 1,
                          })
                        }
                        className="w-full text-[11px]"
                      >
                        <Recycle className="h-3 w-3 text-amber-300" />
                        {isRecyclingCard
                          ? "Vendiendo..."
                          : `Vender 1 dup. (+${unitCoins} GC)`}
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {result.pagination.totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-graphite-900/70 px-4 py-3 text-xs text-slate-300">
              <span className="font-mono">
                Mostrando página {result.pagination.page} de {result.pagination.totalPages} (
                {result.pagination.total.toLocaleString("es-ES")} cartas)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={result.pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={result.pagination.page >= result.pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(result.pagination.totalPages, p + 1))}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tab 2: Acquisition Movements */}
      {tab === "acquisitions" ? (
        movements.length === 0 ? (
          <EmptyState
            title="Sin historial de adquisiciones"
            description="Cada carta obtenida en packs, intercambios o eventos quedará registrada aquí."
          />
        ) : (
          <TacticalPanel>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-obsidian/70 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Carta</th>
                    <th className="px-4 py-3">Origen</th>
                    <th className="px-4 py-3 text-right">Cambio</th>
                    <th className="px-4 py-3 text-right">Stock Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {movements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">
                        {new Date(mov.createdAt).toLocaleString("es-ES")}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{mov.card.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {mov.card.code} · {mov.card.rarityName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-300">
                        {MOVEMENT_LABELS[mov.movementType] ?? mov.movementType}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-mono font-bold",
                          mov.delta > 0 ? "text-emerald-400" : "text-crimson-400",
                        )}
                      >
                        {mov.delta > 0 ? `+${mov.delta}` : mov.delta}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-300">
                        x{mov.balanceAfter}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TacticalPanel>
        )
      ) : null}

      {/* Tab 3: GutoCredits Ledger */}
      {tab === "wallet" ? (
        walletTransactions.length === 0 ? (
          <EmptyState
            title="Sin movimientos de GutoCredits"
            description="Tus bonos, recompensas y compras de packs aparecerán en este ledger contable."
          />
        ) : (
          <TacticalPanel>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-obsidian/70 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Motivo</th>
                    <th className="px-4 py-3 text-right">Importe</th>
                    <th className="px-4 py-3 text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {walletTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">
                        {new Date(tx.createdAt).toLocaleString("es-ES")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="default">
                          {WALLET_TX_LABELS[tx.txType] ?? tx.txType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-300">{tx.reason}</td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-mono font-bold",
                          tx.amount > 0 ? "text-emerald-400" : "text-crimson-400",
                        )}
                      >
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} GC
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-white">
                        {tx.balanceAfter.toLocaleString("es-ES")} GC
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TacticalPanel>
        )
      ) : null}

      <CardInspectModal entry={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
