"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Crown, Pencil, Search, Sparkles, X } from "lucide-react";
import { CardArtwork } from "@/components/cards/card-artwork";
import { RARITY_VISUALS } from "@/components/cards/card-visuals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TacticalPanel,
  TacticalPanelContent,
  TacticalPanelHeader,
} from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import type { InventoryCardEntry } from "@/modules/inventory/domain/types";

const RARITY_WEIGHT: Record<string, number> = {
  LEGENDARY: 5,
  EPIC: 4,
  RARE: 3,
  UNCOMMON: 2,
  COMMON: 1,
};

export function ProfileShowcaseEditorClient({
  ownedCards,
  initialShowcaseIds,
}: {
  ownedCards: InventoryCardEntry[];
  initialShowcaseIds: string[];
}) {
  const router = useRouter();
  const [savedIds, setSavedIds] = React.useState<string[]>(initialShowcaseIds);
  const [isEditing, setIsEditing] = React.useState(false);
  const [draftIds, setDraftIds] = React.useState<string[]>(initialShowcaseIds);
  const [search, setSearch] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const ownedById = React.useMemo(() => {
    const map = new Map<string, InventoryCardEntry>();
    for (const item of ownedCards) {
      map.set(item.card.id, item);
    }
    return map;
  }, [ownedCards]);

  const sortedOwned = React.useMemo(() => {
    return [...ownedCards].sort(
      (a, b) =>
        (RARITY_WEIGHT[b.card.rarity.code] ?? 0) - (RARITY_WEIGHT[a.card.rarity.code] ?? 0) ||
        a.card.name.localeCompare(b.card.name, "es"),
    );
  }, [ownedCards]);

  const displayCards = React.useMemo(() => {
    const custom = savedIds
      .map((id) => ownedById.get(id))
      .filter((entry): entry is InventoryCardEntry => Boolean(entry));
    if (custom.length > 0) return custom.slice(0, 3);
    return sortedOwned.slice(0, 3);
  }, [savedIds, ownedById, sortedOwned]);

  const filteredCandidates = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? sortedOwned.filter((entry) =>
          `${entry.card.name} ${entry.card.code} ${entry.card.category.name}`
            .toLowerCase()
            .includes(q),
        )
      : sortedOwned;
    return list.slice(0, 48);
  }, [sortedOwned, search]);

  const toggleDraftCard = (cardId: string) => {
    setDraftIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), cardId];
      }
      return [...prev, cardId];
    });
  };

  const handleOpenEditor = () => {
    setDraftIds(savedIds.length > 0 ? savedIds : displayCards.map((c) => c.card.id));
    setSearch("");
    setError(null);
    setNotice(null);
    setIsEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/users/me/showcase", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardIds: draftIds }),
      });
      const json = (await res.json()) as {
        data?: { showcaseCardIds: string[] };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo guardar la vitrina.");
      }
      const next = json.data?.showcaseCardIds ?? draftIds;
      setSavedIds(next);
      setIsEditing(false);
      setNotice("Vitrina actualizada correctamente. Ya es visible en tu perfil público.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar la vitrina.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <TacticalPanel className="border-amber-400/25 bg-gradient-to-b from-graphite-900/90 to-graphite-950/90">
      <TacticalPanelHeader className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Crown className="h-4 w-4 text-amber-400" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
            Vitrina Destacada ({displayCards.length} / 3)
          </h2>
          {savedIds.length === 0 && displayCards.length > 0 ? (
            <Badge variant="default" className="text-[10px]">
              Automática
            </Badge>
          ) : savedIds.length > 0 ? (
            <Badge variant="legendary" className="text-[10px]">
              Personalizada
            </Badge>
          ) : null}
        </div>
        {ownedCards.length > 0 ? (
          <Button
            type="button"
            variant={isEditing ? "secondary" : "primary"}
            size="sm"
            onClick={() => (isEditing ? setIsEditing(false) : handleOpenEditor())}
          >
            {isEditing ? (
              <>
                <X className="h-3.5 w-3.5" />
                Cancelar
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" />
                Elegir mis 3 cartas
              </>
            )}
          </Button>
        ) : null}
      </TacticalPanelHeader>

      <TacticalPanelContent className="flex flex-col gap-4">
        {notice ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </div>
        ) : null}

        {displayCards.length === 0 ? (
          <p className="text-sm text-slate-400">
            Abre tu primer pack para desbloquear cartas y mostrar tus 3 favoritas en tu perfil
            público.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {displayCards.map((entry, idx) => {
              const vis = RARITY_VISUALS[entry.card.rarity.code];
              return (
                <div
                  key={entry.card.id}
                  className={cn(
                    "tactical-card-frame group relative flex flex-col overflow-hidden border bg-gradient-to-b from-graphite-900 to-graphite-950 p-3 transition-all duration-300 hover:-translate-y-1",
                    vis.borderClass,
                    vis.glowClass,
                  )}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                      #{idx + 1} VITRINA
                    </span>
                    <Badge variant={vis.badgeVariant}>{entry.card.rarity.name}</Badge>
                  </div>
                  <div className="card-art-grid relative aspect-square w-full overflow-hidden rounded-lg border border-white/10">
                    <CardArtwork
                      src={entry.card.frontImageUrl}
                      alt={entry.card.name}
                      categoryCode={entry.card.category.code}
                      rarityColorHex={entry.card.rarity.colorHex}
                      sizes="(max-width: 640px) 100vw, 280px"
                      variant="card"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-black uppercase tracking-wide text-white">
                        {entry.card.name}
                      </p>
                      <p className="truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {entry.card.category.name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/15 bg-black/50 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      x{entry.quantity}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isEditing ? (
          <div className="mt-2 flex flex-col gap-4 rounded-xl border border-crimson-500/35 bg-obsidian/90 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-xs font-black uppercase tracking-wider text-white">
                  Selecciona hasta 3 cartas de tu inventario ({draftIds.length} / 3)
                </p>
                <p className="text-xs text-slate-400">
                  Haz clic en cualquier carta para añadirla o quitarla de tu vitrina pública.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => setDraftIds([])}
                >
                  Restablecer automática
                </Button>
                <Button type="button" size="sm" disabled={saving} onClick={handleSave}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {saving ? "Guardando..." : "Guardar vitrina"}
                </Button>
              </div>
            </div>

            {error ? (
              <p className="rounded-md border border-crimson-500/40 bg-crimson-950/40 px-3 py-2 text-xs text-crimson-200">
                {error}
              </p>
            ) : null}

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en tus cartas por nombre, código o categoría..."
                className="pl-9 pr-9"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="grid max-h-80 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
              {filteredCandidates.map((entry) => {
                const selectedIdx = draftIds.indexOf(entry.card.id);
                const isSelected = selectedIdx !== -1;
                const vis = RARITY_VISUALS[entry.card.rarity.code];
                return (
                  <button
                    key={entry.card.id}
                    type="button"
                    onClick={() => toggleDraftCard(entry.card.id)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg border p-2 text-left transition-all",
                      isSelected
                        ? "border-amber-400 bg-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.25)]"
                        : "border-white/10 bg-graphite-900/70 hover:border-white/25",
                    )}
                  >
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-white/10 bg-black/40">
                      <CardArtwork
                        src={entry.card.frontImageUrl}
                        alt={entry.card.name}
                        categoryCode={entry.card.category.code}
                        rarityColorHex={entry.card.rarity.colorHex}
                        sizes="48px"
                        variant="card"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{entry.card.name}</p>
                      <p className={cn("truncate font-mono text-[10px] uppercase", vis.starColorClass)}>
                        {entry.card.rarity.name}
                      </p>
                    </div>
                    {isSelected ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 font-mono text-[10px] font-black text-obsidian">
                        {selectedIdx + 1}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </TacticalPanelContent>
    </TacticalPanel>
  );
}
