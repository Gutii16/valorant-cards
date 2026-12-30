"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Filter,
  Lock,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { CollectibleCard } from "@/components/cards/collectible-card";

const CardInspectModal = dynamic(
  () => import("@/components/cards/card-inspect-modal").then((mod) => mod.CardInspectModal),
  { ssr: false },
);
import { EmptyState } from "@/components/feedback/states";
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
import { queryAlbumEntries } from "@/modules/collections/domain/album";
import type {
  AlbumQuery,
  CollectionOverview,
  CollectionSlotItem,
} from "@/modules/collections/domain/types";

const PAGE_SIZE = 12;

const CATEGORY_LABELS: Record<CardCategoryCode, string> = {
  AGENTS: "Agentes",
  WEAPONS: "Armas",
  WEAPON_SKINS: "Skins de Armas",
  MAPS: "Mapas",
  PLAYER_CARDS: "Tarjetas de Jugador",
  SPRAYS: "Grafitis y Sprays",
  GUN_BUDDIES: "Gun Buddies",
  RANKS: "Rangos",
  SPECIAL: "Especiales",
  TITLES: "Títulos",
  FLEX: "Flex y Vaciles",
};

const RARITY_FILTER_OPTIONS: Array<{
  code: RarityCode | "";
  label: string;
  activeClass: string;
}> = [
  { code: "", label: "Todas", activeClass: "border-white/40 bg-white/15 text-white" },
  { code: "COMMON", label: "Común", activeClass: "border-slate-400/60 bg-slate-500/20 text-slate-200" },
  { code: "UNCOMMON", label: "Poco Común", activeClass: "border-emerald-400/60 bg-emerald-500/20 text-emerald-200" },
  { code: "RARE", label: "Rara", activeClass: "border-sky-400/60 bg-sky-500/20 text-sky-200" },
  { code: "EPIC", label: "Épica", activeClass: "border-purple-400/65 bg-purple-500/25 text-purple-200" },
  { code: "LEGENDARY", label: "Legendaria", activeClass: "border-amber-400/70 bg-crimson-600/30 text-amber-200" },
];

export function AlbumBinderClient({
  ownerName,
  collections,
  allSlots,
  initialCollection = "all",
}: {
  ownerName: string;
  collections: CollectionOverview[];
  allSlots: CollectionSlotItem[];
  initialCollection?: string;
}) {
  const [collection, setCollection] = React.useState<string>(initialCollection);
  const [category, setCategory] = React.useState<CardCategoryCode | "">("");
  const [rarity, setRarity] = React.useState<RarityCode | "">("");
  const [status, setStatus] = React.useState<AlbumQuery["status"]>("all");
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<AlbumQuery["sort"]>("slot");
  const [order, setOrder] = React.useState<AlbumQuery["order"]>("asc");
  const [page, setPage] = React.useState(1);
  const [selectedEntry, setSelectedEntry] = React.useState<CollectionSlotItem | null>(null);

  const result = React.useMemo(
    () =>
      queryAlbumEntries(allSlots, {
        collection,
        category: category || undefined,
        rarity: rarity || undefined,
        status,
        q: q || undefined,
        sort,
        order,
        page,
        pageSize: PAGE_SIZE,
      }),
    [allSlots, collection, category, rarity, status, q, sort, order, page],
  );

  const activeCollectionMeta = collections.find((c) => c.slug === collection) ?? null;
  const hasActiveFilters =
    Boolean(q.trim()) ||
    Boolean(category) ||
    Boolean(rarity) ||
    status !== "all" ||
    collection !== "all";

  function resetPageAnd(fn: () => void) {
    fn();
    setPage(1);
  }

  function clearAllFilters() {
    setCollection("all");
    setCategory("");
    setRarity("");
    setStatus("all");
    setQ("");
    setSort("slot");
    setOrder("asc");
    setPage(1);
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Digital Album Cover / Progress Banner */}
      <TacticalPanel className="border-crimson-500/35 bg-gradient-to-br from-graphite-900 via-graphite-950 to-obsidian">
        <TacticalPanelContent className="flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="crimson">
                  <BookOpen className="h-3 w-3" />
                  Álbum Digital Personal
                </Badge>
                <Badge variant="default">
                  {activeCollectionMeta ? activeCollectionMeta.season : "Todas las Temporadas"}
                </Badge>
              </div>
              <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
                {activeCollectionMeta
                  ? activeCollectionMeta.name
                  : `Archivo de ${ownerName}`}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
                {activeCollectionMeta
                  ? activeCollectionMeta.description
                  : "Explora tus cartas descubiertas, identifica espacios bloqueados y gestiona tus duplicados coleccionables."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-white/10 bg-obsidian/75 px-4 py-3">
                <p className="font-mono text-xl font-bold text-white">
                  {result.summary.discoveredCount}/{result.summary.totalSlots}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Descubiertas
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-obsidian/75 px-4 py-3">
                <p className="font-mono text-xl font-bold text-slate-300">
                  {result.summary.missingCount}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Lock className="h-3 w-3 text-slate-500" />
                  Faltantes
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-obsidian/75 px-4 py-3">
                <p className="font-mono text-xl font-bold text-crimson-300">
                  {result.summary.duplicatesCount}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <Copy className="h-3 w-3 text-crimson-400" />
                  Duplicados
                </p>
              </div>
              <div className="rounded-lg border border-crimson-500/35 bg-crimson-500/10 px-4 py-3">
                <p className="font-mono text-xl font-bold text-white">
                  {result.summary.completionPct}%
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-crimson-300">
                  <Sparkles className="h-3 w-3" />
                  Progreso
                </p>
              </div>
            </div>
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-crimson-600 via-crimson-500 to-amber-400 transition-all duration-500"
              style={{ width: `${result.summary.completionPct}%` }}
            />
          </div>

          {/* Collection Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => resetPageAnd(() => setCollection("all"))}
              className={cn(
                "rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                collection === "all"
                  ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                  : "border-white/10 bg-obsidian/60 text-slate-400 hover:border-white/25 hover:text-white",
              )}
            >
              Todas ({allSlots.length})
            </button>
            {collections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => resetPageAnd(() => setCollection(col.slug))}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                  collection === col.slug
                    ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                    : "border-white/10 bg-obsidian/60 text-slate-400 hover:border-white/25 hover:text-white",
                )}
              >
                {col.name} ({col.discoveredCount ?? 0}/{col.totalCards})
              </button>
            ))}
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Filters, Search & Sort Toolbar */}
      <div className="flex flex-col gap-3.5 rounded-xl border border-white/10 bg-graphite-900/85 p-4 shadow-lg">
        {/* Row 1: Prominent Search + Category + Sort */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => resetPageAnd(() => setQ(e.target.value))}
              placeholder="Buscar carta por nombre, código o categoría..."
              className="pr-9 pl-9"
            />
            {q ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => resetPageAnd(() => setQ(""))}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <select
            aria-label="Categoría"
            value={category}
            onChange={(e) =>
              resetPageAnd(() => setCategory(e.target.value as CardCategoryCode | ""))
            }
            className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-crimson-500/70 md:col-span-3"
          >
            <option value="">Todas las categorías</option>
            {CARD_CATEGORIES.map((code) => (
              <option key={code} value={code}>
                {CATEGORY_LABELS[code] ?? code}
              </option>
            ))}
          </select>

          <div className="flex gap-2 md:col-span-4">
            <select
              aria-label="Ordenar por"
              value={sort}
              onChange={(e) =>
                resetPageAnd(() => setSort(e.target.value as AlbumQuery["sort"]))
              }
              className="h-10 flex-1 rounded-md border border-white/15 bg-obsidian/80 px-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-crimson-500/70"
            >
              <option value="slot">Orden: Álbum (#)</option>
              <option value="name">Orden: Nombre (A–Z)</option>
              <option value="rarity">Orden: Rareza</option>
              <option value="category">Orden: Categoría</option>
              <option value="acquired_at">Orden: Obtención</option>
            </select>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
              title="Cambiar dirección de orden"
              className="px-3 font-mono text-xs"
            >
              {order === "asc" ? "ASC" : "DESC"}
            </Button>
          </div>
        </div>

        {/* Row 2: Quick Status Pills + Quick Rarity Pills */}
        <div className="flex flex-col justify-between gap-3 border-t border-white/8 pt-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <Filter className="h-3 w-3" />
              Estado:
            </span>
            {(
              [
                { value: "all", label: "Todas" },
                { value: "owned", label: "Descubiertas" },
                { value: "missing", label: "No conseguidas" },
                { value: "duplicates", label: "Duplicados" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => resetPageAnd(() => setStatus(opt.value))}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  status === opt.value
                    ? "border-crimson-500/70 bg-crimson-600 text-white"
                    : "border-white/10 bg-obsidian/60 text-slate-400 hover:border-white/25 hover:text-white",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Rareza:
            </span>
            {RARITY_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.code || "ALL"}
                type="button"
                onClick={() => resetPageAnd(() => setRarity(opt.code))}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  rarity === opt.code
                    ? opt.activeClass
                    : "border-white/10 bg-obsidian/60 text-slate-400 hover:border-white/25 hover:text-white",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Result count + Reset Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5">
          <span className="font-mono text-xs text-slate-400">
            Mostrando <strong className="text-white">{result.items.length}</strong> de{" "}
            <strong className="text-white">{result.pagination.total}</strong> espacios
          </span>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-300 transition-colors hover:border-crimson-400/50 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 text-crimson-400" />
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </div>

      {/* Binder Page Grid */}
      {result.items.length === 0 ? (
        <EmptyState
          title="No hay cartas en esta vista"
          description="Prueba limpiando los filtros o abre nuevos packs para descubrir cartas en tu álbum."
        />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${collection}-${result.pagination.page}-${status}-${sort}-${order}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-graphite-950/60 p-4 sm:grid-cols-3 sm:p-6 lg:grid-cols-4"
          >
            {result.items.map((entry) => (
              <CollectibleCard
                key={`${entry.collectionId}-${entry.card.id}`}
                card={entry.card}
                slotNumber={entry.slotNumber}
                locked={!entry.discovered}
                quantity={entry.quantity}
                onSelect={() => setSelectedEntry(entry)}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Binder Pagination */}
      {result.pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-graphite-900/75 px-4 py-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={result.pagination.page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Página anterior
          </Button>
          <span className="font-mono text-xs font-semibold text-slate-300">
            Página {result.pagination.page} de {result.pagination.totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={result.pagination.page >= result.pagination.totalPages}
            onClick={() => setPage((p) => Math.min(result.pagination.totalPages, p + 1))}
          >
            Página siguiente
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}

      <CardInspectModal
        entry={selectedEntry}
        lockedMode
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}
