"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeftRight, BookOpen, Copy, Search } from "lucide-react";
import { CATEGORY_VISUALS } from "@/components/cards/card-visuals";
import { CollectibleCard } from "@/components/cards/collectible-card";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TacticalPanel,
  TacticalPanelContent,
  TacticalPanelHeader,
} from "@/components/ui/tactical-panel";
import {
  CARD_CATEGORIES,
  RARITY_CODES,
  type CardCategoryCode,
  type RarityCode,
} from "@/modules/cards/domain/rarities";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";
import {
  queryInventoryEntries,
  type InventoryCardEntry,
} from "@/modules/inventory/domain/types";

const CardInspectModal = dynamic(
  () => import("@/components/cards/card-inspect-modal").then((mod) => mod.CardInspectModal),
  { ssr: false },
);

const RARITY_LABELS_ES: Record<RarityCode, string> = {
  COMMON: "Común",
  UNCOMMON: "Poco Común",
  RARE: "Rara",
  EPIC: "Épica",
  LEGENDARY: "Legendaria",
};

export function PublicAlbumBrowserClient({
  ownerUsername,
  ownerDisplayName,
  isOwner,
  entries,
}: {
  ownerUsername: string;
  ownerDisplayName: string;
  isOwner: boolean;
  entries: InventoryCardEntry[];
}) {
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<CardCategoryCode | "">("");
  const [rarity, setRarity] = React.useState<RarityCode | "">("");
  const [duplicatesOnly, setDuplicatesOnly] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<CollectionSlotItem | null>(null);

  const duplicateCount = React.useMemo(
    () => entries.filter((e) => e.duplicates > 0).length,
    [entries],
  );

  const result = React.useMemo(
    () =>
      queryInventoryEntries(entries, {
        q: search || undefined,
        category: category || undefined,
        rarity: rarity || undefined,
        duplicatesOnly,
        sort: "rarity",
        order: "desc",
        page,
        pageSize: 24,
      }),
    [entries, search, category, rarity, duplicatesOnly, page],
  );

  return (
    <TacticalPanel className="border-white/12">
      <TacticalPanelHeader className="flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
            <BookOpen className="h-5 w-5 text-crimson-400" />
            Álbum de {ownerDisplayName} ({entries.length.toLocaleString("es-ES")} cartas)
          </h2>
          <p className="text-xs text-slate-400">
            {isOwner
              ? "Vista pública de tu álbum. Otros jugadores pueden ver tus cartas y proponerte intercambios."
              : "Explora sus cartas y pulsa «Pedir intercambio» en cualquiera para preconfigurar la oferta al instante."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="uncommon">
            <Copy className="h-3 w-3" />
            {duplicateCount} con duplicados
          </Badge>
          {!isOwner ? (
            <Button asChild size="sm" variant="primary">
              <Link href={`/trades?to=${encodeURIComponent(ownerUsername)}`}>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Intercambiar con @{ownerUsername}
              </Link>
            </Button>
          ) : null}
        </div>
      </TacticalPanelHeader>

      <TacticalPanelContent className="flex flex-col gap-5 p-5">
        {/* Filters */}
        <div className="grid gap-3 rounded-xl border border-white/10 bg-obsidian/70 p-3.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Buscar en el álbum de ${ownerDisplayName}...`}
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
            className="h-10 rounded-md border border-white/15 bg-graphite-900 px-3 text-xs text-white md:col-span-2"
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
            className="h-10 rounded-md border border-white/15 bg-graphite-900 px-3 text-xs text-white md:col-span-2"
          >
            <option value="">Todas las rarezas</option>
            {RARITY_CODES.map((code) => (
              <option key={code} value={code}>
                {RARITY_LABELS_ES[code]}
              </option>
            ))}
          </select>

          <div className="md:col-span-3">
            <Button
              type="button"
              size="md"
              variant={duplicatesOnly ? "primary" : "outline"}
              onClick={() => {
                setDuplicatesOnly((prev) => !prev);
                setPage(1);
              }}
              className="w-full text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              {duplicatesOnly ? "Solo duplicados ✓" : "Solo duplicados (x2+)"}
            </Button>
          </div>
        </div>

        {/* Cards Grid */}
        {result.items.length === 0 ? (
          <EmptyState
            title="Sin cartas en esta vista"
            description={
              entries.length === 0
                ? `${ownerDisplayName} todavía no ha conseguido cartas en su álbum.`
                : "Ninguna carta coincide con los filtros seleccionados."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {result.items.map((item) => {
                const tradeHref = `/trades?to=${encodeURIComponent(ownerUsername)}&want=${encodeURIComponent(item.card.id)}&wantName=${encodeURIComponent(item.card.name)}`;
                return (
                  <div key={item.card.id} className="flex flex-col gap-2">
                    <CollectibleCard
                      card={item.card}
                      quantity={item.quantity}
                      onSelect={() =>
                        setSelected({
                          slotNumber: 0,
                          collectionId: "public-album",
                          collectionSlug: "public-album",
                          collectionName: `Álbum de ${ownerDisplayName}`,
                          card: item.card,
                          discovered: true,
                          quantity: item.quantity,
                          duplicates: item.duplicates,
                          firstAcquiredAt: item.firstAcquiredAt,
                        })
                      }
                    />
                    {!isOwner ? (
                      <Button
                        asChild
                        size="sm"
                        variant={item.duplicates > 0 ? "primary" : "secondary"}
                        className="w-full text-[11px]"
                      >
                        <Link href={tradeHref}>
                          <ArrowLeftRight className="h-3 w-3" />
                          {item.duplicates > 0 ? "Pedir duplicado" : "Pedir intercambio"}
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {result.pagination.totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-obsidian/70 px-4 py-3 text-xs text-slate-300">
                <span className="font-mono">
                  Página {result.pagination.page} de {result.pagination.totalPages} (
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
          </>
        )}
      </TacticalPanelContent>

      <CardInspectModal entry={selected} onClose={() => setSelected(null)} />
    </TacticalPanel>
  );
}
