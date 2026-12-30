"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { CollectibleCard } from "@/components/cards/collectible-card";
import { CardInspectModal } from "@/components/cards/card-inspect-modal";
import { EmptyState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CARD_CATEGORIES, RARITY_CODES } from "@/modules/cards/domain/rarities";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";

const PAGE_SIZE = 24;

const RARITY_LABELS: Record<string, string> = {
  COMMON: "Común",
  UNCOMMON: "Poco Común",
  RARE: "Rara",
  EPIC: "Épica",
  LEGENDARY: "Legendaria",
};

const CATEGORY_LABELS: Record<string, string> = {
  AGENTS: "Agentes",
  WEAPONS: "Armas",
  WEAPON_SKINS: "Skins de Armas",
  MAPS: "Mapas",
  PLAYER_CARDS: "Tarjetas de Jugador",
  SPRAYS: "Sprays y Grafitis",
  GUN_BUDDIES: "Gun Buddies",
  RANKS: "Rangos",
  TITLES: "Títulos",
  FLEX: "Flex",
  SPECIAL_GUTACREW: "Especiales GutaCrew",
};

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);

  return pages;
}

export function CollectionDetailClient({ slots }: { slots: CollectionSlotItem[] }) {
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<string>("ALL");
  const [rarity, setRarity] = React.useState<string>("ALL");
  const [page, setPage] = React.useState<number>(1);
  const [selected, setSelected] = React.useState<CollectionSlotItem | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return slots.filter((slot) => {
      if (category !== "ALL" && slot.card.category.code !== category) return false;
      if (rarity !== "ALL" && slot.card.rarity.code !== rarity) return false;
      if (q) {
        const hay = `${slot.card.name} ${slot.card.code} ${slot.card.category.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [slots, search, category, rarity]);

  React.useEffect(() => {
    setPage(1);
  }, [search, category, rarity]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedSlots = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const pageNumbers = getPageNumbers(safePage, totalPages);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 rounded-xl border border-white/10 bg-graphite-900/75 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar carta por nombre o código..."
            className="pl-9 pr-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <select
          aria-label="Filtrar por categoría"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-crimson-500/70 sm:col-span-3"
        >
          <option value="ALL">Todas las categorías</option>
          {CARD_CATEGORIES.map((code) => (
            <option key={code} value={code}>
              {CATEGORY_LABELS[code] ?? code}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por rareza"
          value={rarity}
          onChange={(e) => setRarity(e.target.value)}
          className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-crimson-500/70 sm:col-span-3"
        >
          <option value="ALL">Todas las rarezas</option>
          {RARITY_CODES.map((code) => (
            <option key={code} value={code}>
              {RARITY_LABELS[code] ?? code}
            </option>
          ))}
        </select>
      </div>

      {filtered.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <p>
            Mostrando{" "}
            <span className="font-mono font-semibold text-white">
              {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filtered.length)}
            </span>{" "}
            de <span className="font-mono font-semibold text-white">{filtered.length}</span> cartas
          </p>
          {totalPages > 1 ? (
            <p className="font-mono text-slate-400">
              Página <span className="font-semibold text-white">{safePage}</span> / {totalPages}
            </p>
          ) : null}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin cartas coincidentes"
          description="Ajusta los filtros de búsqueda, categoría o rareza para explorar esta colección."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {paginatedSlots.map((slot) => (
              <CollectibleCard
                key={slot.card.id}
                card={slot.card}
                slotNumber={slot.slotNumber}
                quantity={slot.quantity}
                onSelect={() => setSelected(slot)}
              />
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-graphite-900/65 px-4 py-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {pageNumbers.map((item, idx) =>
                  item === "ellipsis" ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 font-mono text-xs text-slate-500"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => goToPage(item)}
                      className={`h-8 min-w-8 rounded-md px-2.5 font-mono text-xs font-bold transition-colors ${
                        item === safePage
                          ? "bg-crimson-500 text-white shadow-[0_0_12px_rgba(255,70,85,0.4)]"
                          : "border border-white/10 bg-obsidian/70 text-slate-300 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
              >
                Siguiente
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </>
      )}

      <CardInspectModal entry={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
