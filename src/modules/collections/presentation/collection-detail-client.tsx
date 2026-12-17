"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { CollectibleCard } from "@/components/cards/collectible-card";
import { CardInspectModal } from "@/components/cards/card-inspect-modal";
import { EmptyState } from "@/components/feedback/states";
import { Input } from "@/components/ui/input";
import { CARD_CATEGORIES, RARITY_CODES } from "@/modules/cards/domain/rarities";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";

export function CollectionDetailClient({ slots }: { slots: CollectionSlotItem[] }) {
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<string>("ALL");
  const [rarity, setRarity] = React.useState<string>("ALL");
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

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 rounded-xl border border-white/10 bg-graphite-900/75 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar carta por nombre o código..."
            className="pl-9"
          />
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
              {code}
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
              {code}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin cartas coincidentes"
          description="Ajusta los filtros de búsqueda, categoría o rareza para explorar esta colección."
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((slot) => (
            <CollectibleCard
              key={slot.card.id}
              card={slot.card}
              slotNumber={slot.slotNumber}
              quantity={slot.quantity}
              onSelect={() => setSelected(slot)}
            />
          ))}
        </div>
      )}

      <CardInspectModal entry={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
