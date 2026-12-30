"use client";

import * as React from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { Calendar, Copy, Layers, Lock, RotateCw, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getCardCurrencyInfo } from "@/modules/cards/domain/pricing";
import type { CollectionSlotItem } from "@/modules/collections/domain/types";
import { CardArtwork } from "./card-artwork";
import { CATEGORY_VISUALS, RARITY_VISUALS } from "./card-visuals";

export function CardInspectModal({
  entry,
  lockedMode = false,
  onClose,
}: {
  entry: CollectionSlotItem | null;
  lockedMode?: boolean;
  onClose: () => void;
}) {
  const [flippedCardId, setFlippedCardId] = React.useState<string | null>(null);

  if (!entry) return null;

  const showBack = flippedCardId === entry.card.id;

  const isLocked = lockedMode && !entry.discovered;
  const { card } = entry;
  const rarityStyle = RARITY_VISUALS[card.rarity.code];
  const categoryStyle = CATEGORY_VISUALS[card.category.code];
  const CategoryIcon = categoryStyle.icon;
  const metadataEntries = Object.entries(card.metadata ?? {});
  const hasCustomArtwork =
    card.category.code === "TITLES" ||
    (Boolean(card.frontImageUrl) && card.frontImageUrl !== "/placeholders/card-emblem.svg");
  const currencyInfo = getCardCurrencyInfo({
    categoryCode: card.category.code,
    rarityCode: card.rarity.code,
    metadata: card.metadata,
  });

  return (
    <Dialog.Root open={Boolean(entry)} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-white/15 bg-graphite-950 p-5 shadow-2xl focus:outline-none sm:p-7">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-slate-400">
                  #{String(entry.slotNumber).padStart(3, "0")} {"//"} {card.code}
                </span>
                <Badge variant={rarityStyle.badgeVariant}>{card.rarity.name}</Badge>
                <Badge variant="default">{card.category.name}</Badge>
              </div>
              <Dialog.Title className="mt-2 font-display text-2xl font-black uppercase tracking-wide text-white">
                {isLocked ? "Carta No Descubierta" : card.name}
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                Detalles técnicos y estado de colección de la carta seleccionada.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button type="button" size="icon" variant="ghost" aria-label="Cerrar detalle">
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-12">
            {/* Visual Card Stage */}
            <div className="flex flex-col items-center gap-3 md:col-span-5">
              {isLocked ? (
                <div className="relative flex aspect-[3/4.2] w-full max-w-[260px] flex-col justify-between overflow-hidden rounded-xl border-2 border-dashed border-white/15 bg-graphite-900 p-5 shadow-2xl">
                  <div className="m-auto flex flex-col items-center gap-3 text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-obsidian text-slate-500">
                      <Lock className="h-8 w-8" />
                    </div>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-slate-400">
                      Espacio Bloqueado
                    </p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setFlippedCardId((prev) => (prev === entry.card.id ? null : entry.card.id))
                  }
                  aria-label={showBack ? "Girar carta al anverso" : "Girar carta al reverso"}
                  title="Haz clic en la carta para darle la vuelta"
                  className="group relative aspect-[3/4.2] w-full max-w-[260px] cursor-pointer text-left transition-transform duration-200 hover:scale-[1.02] focus:outline-none"
                  style={{ perspective: "1200px" }}
                >
                  <div
                    style={{
                      transformStyle: "preserve-3d",
                      WebkitTransformStyle: "preserve-3d",
                      transition: "transform 0.62s cubic-bezier(0.22, 1, 0.36, 1)",
                      transform: showBack ? "rotateY(180deg)" : "rotateY(0deg)",
                    }}
                    className="relative h-full w-full"
                  >
                    {/* FRONT FACE */}
                    <div
                      style={{
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(0deg) translateZ(1px)",
                        pointerEvents: showBack ? "none" : "auto",
                      }}
                      className={cn(
                        "tactical-card-frame holo-sheen absolute inset-0 flex flex-col justify-between overflow-hidden border-2 bg-gradient-to-b from-[#171923] to-[#0e1017] p-5 shadow-2xl",
                        rarityStyle.borderClass,
                      )}
                    >
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-0 bg-gradient-to-b",
                          rarityStyle.glowClass,
                        )}
                      />
                      <span
                        className={cn(
                          "pointer-events-none absolute top-2 left-2 z-20 h-3.5 w-3.5 border-t-2 border-l-2",
                          rarityStyle.cornerBorderClass,
                        )}
                      />
                      <span
                        className={cn(
                          "pointer-events-none absolute top-2 right-2 z-20 h-3.5 w-3.5 border-t-2 border-r-2",
                          rarityStyle.cornerBorderClass,
                        )}
                      />
                      <span
                        className={cn(
                          "pointer-events-none absolute bottom-2 left-2 z-20 h-3.5 w-3.5 border-b-2 border-l-2",
                          rarityStyle.cornerBorderClass,
                        )}
                      />
                      <span
                        className={cn(
                          "pointer-events-none absolute right-2 bottom-2 z-20 h-3.5 w-3.5 border-r-2 border-b-2",
                          rarityStyle.cornerBorderClass,
                        )}
                      />
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="font-mono text-[10px] text-slate-400">{card.code}</span>
                        <span className="font-mono text-[10px] text-crimson-300">{card.season}</span>
                      </div>
                      <div className="card-art-grid relative z-10 my-2.5 flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/85 p-2.5">
                        <div
                          className="pointer-events-none absolute inset-0 opacity-25"
                          style={{
                            background: `radial-gradient(circle at 50% 45%, ${card.rarity.colorHex}, transparent 72%)`,
                          }}
                        />
                        {hasCustomArtwork ? (
                          <CardArtwork
                            src={card.frontImageUrl}
                            alt={card.name}
                            categoryCode={card.category.code}
                            rarityColorHex={card.rarity.colorHex}
                            sizes="260px"
                            variant="modal"
                          />
                        ) : (
                          <div className="relative flex flex-col items-center gap-3">
                            <div className="tactical-clip flex h-24 w-24 items-center justify-center border border-white/15 bg-obsidian/85">
                              <CategoryIcon className={cn("h-10 w-10", categoryStyle.accentClass)} />
                            </div>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
                              {card.subcategory ?? card.category.name}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="relative z-10 border-t border-white/10 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-crimson-400">
                            {card.category.name}
                          </span>
                          <span className={cn("shrink-0 font-mono text-[10px] tracking-tighter", rarityStyle.starColorClass)}>
                            {rarityStyle.stars}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-display text-base font-bold uppercase text-white">
                          {card.name}
                        </p>
                      </div>
                    </div>

                    {/* BACK FACE */}
                    <div
                      style={{
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(180deg) translateZ(1px)",
                        pointerEvents: showBack ? "auto" : "none",
                      }}
                      className={cn(
                        "absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border-2 p-5 shadow-2xl",
                        card.rarity.code === "LEGENDARY"
                          ? "border-amber-400/85 bg-gradient-to-br from-[#3d0a18] via-[#210710] to-[#120409] shadow-[0_0_34px_rgba(255,46,76,0.5)]"
                          : card.rarity.code === "EPIC"
                            ? "border-purple-400/80 bg-gradient-to-br from-[#2d1248] via-[#1a0b2e] to-[#0e061a] shadow-[0_0_26px_rgba(192,132,252,0.38)]"
                            : card.rarity.code === "RARE"
                              ? "border-sky-400/75 bg-gradient-to-br from-[#0b2542] via-[#0c182e] to-[#070e1c] shadow-[0_0_22px_rgba(56,189,248,0.3)]"
                              : card.rarity.code === "UNCOMMON"
                                ? "border-emerald-400/70 bg-gradient-to-br from-[#0a2b20] via-[#0a1c17] to-[#06100d] shadow-[0_0_20px_rgba(52,211,153,0.25)]"
                                : "border-slate-400/60 bg-gradient-to-br from-[#232734] via-[#151822] to-[#0c0e14] shadow-[0_0_20px_rgba(148,163,184,0.2)]",
                      )}
                    >
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-0",
                          card.rarity.code === "LEGENDARY"
                            ? "bg-[radial-gradient(circle_at_50%_38%,rgba(255,46,76,0.42),rgba(251,191,36,0.12)_48%,transparent_72%)]"
                            : card.rarity.code === "EPIC"
                              ? "bg-[radial-gradient(circle_at_50%_38%,rgba(192,132,252,0.34),transparent_70%)]"
                              : card.rarity.code === "RARE"
                                ? "bg-[radial-gradient(circle_at_50%_38%,rgba(56,189,248,0.3),transparent_70%)]"
                                : card.rarity.code === "UNCOMMON"
                                  ? "bg-[radial-gradient(circle_at_50%_38%,rgba(52,211,153,0.28),transparent_70%)]"
                                  : "bg-[radial-gradient(circle_at_50%_38%,rgba(148,163,184,0.22),transparent_70%)]",
                        )}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.03)_0px,rgba(255,255,255,0.03)_2px,transparent_2px,transparent_12px)]" />
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-2.5 rounded-lg border",
                          card.rarity.code === "LEGENDARY"
                            ? "border-amber-400/35"
                            : card.rarity.code === "EPIC"
                              ? "border-purple-400/30"
                              : card.rarity.code === "RARE"
                                ? "border-sky-400/25"
                                : card.rarity.code === "UNCOMMON"
                                  ? "border-emerald-400/25"
                                  : "border-slate-400/25",
                        )}
                      />
                      <div className="relative z-10 m-auto flex flex-col items-center gap-3 text-center">
                        <div
                          className={cn(
                            "relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 bg-black",
                            card.rarity.code === "LEGENDARY"
                              ? "border-amber-400/80 shadow-[0_0_30px_rgba(255,46,76,0.65)]"
                              : card.rarity.code === "EPIC"
                                ? "border-purple-400/75 shadow-[0_0_26px_rgba(192,132,252,0.5)]"
                                : card.rarity.code === "RARE"
                                  ? "border-sky-400/70 shadow-[0_0_24px_rgba(56,189,248,0.45)]"
                                  : card.rarity.code === "UNCOMMON"
                                    ? "border-emerald-400/65 shadow-[0_0_22px_rgba(52,211,153,0.4)]"
                                    : "border-slate-400/60 shadow-[0_0_20px_rgba(148,163,184,0.3)]",
                          )}
                        >
                          <Image
                            src="/logo.png"
                            alt="GutaCrew Cards"
                            width={96}
                            height={96}
                            className="h-full w-full scale-105 object-cover"
                          />
                        </div>
                        <p className="font-display text-xs font-black uppercase tracking-[0.2em] text-white/95">
                          GUTACREW CARDS
                        </p>
                        <p className="text-[11px] text-slate-300">{entry.collectionName}</p>
                      </div>
                    </div>
                  </div>
                </button>
              )}

              {!isLocked ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setFlippedCardId((prev) => (prev === entry.card.id ? null : entry.card.id))
                  }
                >
                  <RotateCw
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-300",
                      showBack && "rotate-180",
                    )}
                  />
                  {showBack ? "Ver anverso" : "Ver reverso"}
                </Button>
              ) : null}
            </div>

            {/* Specs & Ownership Info */}
            <div className="flex flex-col gap-5 md:col-span-7">
              {isLocked ? (
                <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4 text-sm text-slate-300">
                  <p className="font-semibold text-white">Aún no has descubierto esta carta.</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Abre packs de la colección{" "}
                    <strong className="text-slate-200">{entry.collectionName}</strong> o negocia
                    intercambios con la comunidad GutaCrew para desbloquear este espacio del álbum.
                  </p>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-slate-300">{card.description}</p>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-md border border-white/10 bg-obsidian/65 p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <Layers className="h-3.5 w-3.5 text-crimson-400" />
                    Colección
                  </p>
                  <p className="mt-1 font-semibold text-white">{entry.collectionName}</p>
                </div>
                <div className="rounded-md border border-white/10 bg-obsidian/65 p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-crimson-400" />
                    Publicación
                  </p>
                  <p className="mt-1 font-semibold text-white">
                    {new Date(card.publishedAt).toLocaleDateString("es-ES")} ({card.season})
                  </p>
                </div>
                {currencyInfo ? (
                  <div className="col-span-2 rounded-md border border-white/10 bg-obsidian/65 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      Valor y Obtención en VALORANT
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-bold text-white">
                      <span>{currencyInfo.label}</span>
                      <span className="font-sans text-xs font-normal text-slate-400">
                        · {currencyInfo.obtainability}
                      </span>
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Ownership stats */}
              <div className="rounded-lg border border-white/10 bg-graphite-900/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-crimson-400">
                  Estado en tu álbum
                </p>
                {entry.discovered ? (
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <p className="font-mono text-lg font-bold text-white">x{entry.quantity}</p>
                      <p className="text-[11px] text-slate-400">Copias totales</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 font-mono text-lg font-bold text-crimson-300">
                        <Copy className="h-3.5 w-3.5" />
                        {entry.duplicates}
                      </p>
                      <p className="text-[11px] text-slate-400">Duplicados</p>
                    </div>
                    <div>
                      <p className="font-mono text-xs font-semibold text-white">
                        {entry.firstAcquiredAt
                          ? new Date(entry.firstAcquiredAt).toLocaleDateString("es-ES")
                          : "—"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">Obtenida</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-400">
                    Sin copias en tu inventario actualmente.
                  </p>
                )}
              </div>

              {!isLocked && metadataEntries.length > 0 ? (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-crimson-400" />
                    Metadatos de la carta
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {metadataEntries.map(([key, value]) => (
                      <span
                        key={key}
                        className="rounded border border-white/10 bg-obsidian/80 px-2.5 py-1 font-mono text-[11px] text-slate-300"
                      >
                        <span className="text-slate-500">{key}:</span>{" "}
                        <span className="text-white">{String(value)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
