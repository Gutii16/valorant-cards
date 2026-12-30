"use client";

import * as React from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, Copy, Layers, Lock, RotateCw, Sparkles, X } from "lucide-react";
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
  const [expandedMetaCardId, setExpandedMetaCardId] = React.useState<string | null>(null);

  if (!entry) return null;

  const showBack = flippedCardId === entry.card.id;
  const showMetadata = expandedMetaCardId === entry.card.id;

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
  const rawLore =
    typeof card.metadata?.lore === "string" && card.metadata.lore.trim().length > 0
      ? card.metadata.lore.trim()
      : card.description.trim();

  // Hide the Lore box when the description is just a generic auto-generated template repeating name/price
  const isGenericDescription =
    !rawLore ||
    /de valorant\s*:/i.test(rawLore) ||
    /^pase de batalla de valorant\s*\.?$/i.test(rawLore) ||
    /^tienda de accesorios/i.test(rawLore) ||
    rawLore.toLowerCase() === card.name.toLowerCase();
  const hasRealLore = !isGenericDescription;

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
                <div
                  className={cn(
                    "tactical-card-frame relative flex aspect-[3/4.2] w-full max-w-[260px] flex-col justify-between overflow-hidden border-2 border-dashed bg-gradient-to-b from-[#171923] to-[#0e1017] p-4 shadow-2xl",
                    rarityStyle.borderClass,
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-widest text-slate-500">
                    <span>{card.code}</span>
                    <span>BLOQUEADA</span>
                  </div>

                  <div className="card-art-grid relative my-2 flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-obsidian/85 p-3">
                    <div className="pointer-events-none flex h-full w-full items-center justify-center opacity-35 brightness-75 saturate-50">
                      <CardArtwork
                        src={card.frontImageUrl}
                        alt="Carta bloqueada"
                        categoryCode={card.category.code}
                        rarityColorHex={card.rarity.colorHex}
                        sizes="240px"
                        variant="card"
                      />
                    </div>
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-obsidian/45 backdrop-blur-[1px]">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-obsidian/90 text-slate-300 shadow-xl">
                        <Lock className="h-7 w-7" />
                      </div>
                      <span className="rounded-md border border-white/15 bg-obsidian/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300">
                        Bloqueada
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {card.category.name}
                    </span>
                    <span className="font-mono text-xs font-black tracking-widest text-slate-500">
                      ???
                    </span>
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

                    {/* BACK FACE (Mezcla B + C sin marca de agua repetida) */}
                    {(() => {
                      const backTheme =
                        card.rarity.code === "LEGENDARY"
                          ? {
                              hex: "#fbbf24",
                              hex2: "#ff2e4c",
                              glow: "rgba(255,46,76,0.52)",
                              ring: "rgba(251,191,36,0.92)",
                              pillBg: "rgba(251,191,36,0.2)",
                              bg: "linear-gradient(150deg, #3c0a18 0%, #230912 48%, #100409 100%)",
                            }
                          : card.rarity.code === "EPIC"
                            ? {
                                hex: "#c084fc",
                                hex2: "#e879f9",
                                glow: "rgba(192,132,252,0.48)",
                                ring: "rgba(192,132,252,0.88)",
                                pillBg: "rgba(192,132,252,0.18)",
                                bg: "linear-gradient(150deg, #2d104b 0%, #190a2d 55%, #0c0517 100%)",
                              }
                            : card.rarity.code === "RARE"
                              ? {
                                  hex: "#38bdf8",
                                  hex2: "#7dd3fc",
                                  glow: "rgba(56,189,248,0.42)",
                                  ring: "rgba(56,189,248,0.85)",
                                  pillBg: "rgba(56,189,248,0.16)",
                                  bg: "linear-gradient(150deg, #082442 0%, #0a162b 55%, #050b16 100%)",
                                }
                              : card.rarity.code === "UNCOMMON"
                                ? {
                                    hex: "#34d399",
                                    hex2: "#6ee7b7",
                                    glow: "rgba(52,211,153,0.38)",
                                    ring: "rgba(52,211,153,0.8)",
                                    pillBg: "rgba(52,211,153,0.16)",
                                    bg: "linear-gradient(150deg, #07291e 0%, #091a15 55%, #050d0a 100%)",
                                  }
                                : {
                                    hex: "#94a3b8",
                                    hex2: "#cbd5e1",
                                    glow: "rgba(148,163,184,0.34)",
                                    ring: "rgba(148,163,184,0.75)",
                                    pillBg: "rgba(148,163,184,0.16)",
                                    bg: "linear-gradient(150deg, #1e222e 0%, #12151e 55%, #090b10 100%)",
                                  };

                      return (
                        <div
                          style={{
                            backfaceVisibility: "hidden",
                            WebkitBackfaceVisibility: "hidden",
                            transform: "rotateY(180deg) translateZ(1px)",
                            pointerEvents: showBack ? "auto" : "none",
                            background: backTheme.bg,
                            borderColor: backTheme.ring,
                            boxShadow: `0 18px 42px -14px ${backTheme.glow}`,
                          }}
                          className="tactical-card-frame holo-sheen absolute inset-0 flex flex-col justify-between overflow-hidden border-2 p-4 text-center shadow-2xl"
                        >
                          {/* Carbon lines */}
                          <div className="card-carbon-lines pointer-events-none absolute inset-0" />
                          {/* Vertical energy pillar */}
                          <div
                            className="pointer-events-none absolute inset-y-0 left-1/2 w-24 -translate-x-1/2 opacity-40"
                            style={{
                              background: `linear-gradient(90deg, transparent, ${backTheme.glow}, transparent)`,
                            }}
                          />
                          {/* Geometric Sunburst & Diamond SVG */}
                          <svg
                            viewBox="0 0 300 420"
                            className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                          >
                            <defs>
                              <radialGradient
                                id={`sun-back-${card.id}`}
                                cx="50%"
                                cy="48%"
                                r="55%"
                              >
                                <stop offset="0%" stopColor={backTheme.hex} stopOpacity="0.38" />
                                <stop offset="55%" stopColor={backTheme.hex2} stopOpacity="0.1" />
                                <stop offset="100%" stopColor={backTheme.hex} stopOpacity="0" />
                              </radialGradient>
                            </defs>
                            <rect width="300" height="420" fill={`url(#sun-back-${card.id})`} />
                            <g stroke={backTheme.hex} strokeOpacity="0.22" strokeWidth="1">
                              <line x1="150" y1="200" x2="150" y2="12" />
                              <line x1="150" y1="200" x2="150" y2="408" />
                              <line x1="150" y1="200" x2="12" y2="200" />
                              <line x1="150" y1="200" x2="288" y2="200" />
                              <line x1="150" y1="200" x2="24" y2="46" />
                              <line x1="150" y1="200" x2="276" y2="46" />
                              <line x1="150" y1="200" x2="24" y2="354" />
                              <line x1="150" y1="200" x2="276" y2="354" />
                              <polygon
                                points="150,52 248,200 150,348 52,200"
                                fill="none"
                                stroke={backTheme.hex2}
                                strokeOpacity="0.3"
                                strokeWidth="1.3"
                              />
                            </g>
                          </svg>

                          {/* Corner accent brackets */}
                          <span
                            className="pointer-events-none absolute top-2 left-2 z-20 h-3.5 w-3.5 border-t-2 border-l-2"
                            style={{ borderColor: backTheme.hex }}
                          />
                          <span
                            className="pointer-events-none absolute top-2 right-2 z-20 h-3.5 w-3.5 border-t-2 border-r-2"
                            style={{ borderColor: backTheme.hex }}
                          />
                          <span
                            className="pointer-events-none absolute bottom-2 left-2 z-20 h-3.5 w-3.5 border-b-2 border-l-2"
                            style={{ borderColor: backTheme.hex }}
                          />
                          <span
                            className="pointer-events-none absolute right-2 bottom-2 z-20 h-3.5 w-3.5 border-r-2 border-b-2"
                            style={{ borderColor: backTheme.hex }}
                          />

                          {/* Vertical side cyber labels */}
                          <span
                            className="card-vertical-label pointer-events-none absolute top-1/2 left-1.5 z-10 -translate-y-1/2 font-mono text-[9px] uppercase tracking-[0.26em] opacity-50"
                            style={{ color: backTheme.hex }}
                          >
                            {"// "}
                            {card.rarity.name}
                          </span>
                          <span
                            className="card-vertical-label pointer-events-none absolute top-1/2 right-1.5 z-10 -translate-y-1/2 rotate-180 font-mono text-[9px] uppercase tracking-[0.26em] opacity-50"
                            style={{ color: backTheme.hex }}
                          >
                            GUTACREW {"//"} {card.season}
                          </span>

                          {/* Top micro bar */}
                          <div className="relative z-10 flex items-center justify-between px-3 pt-0.5 font-mono text-[10px] text-white/70">
                            <span className="truncate">{card.code}</span>
                            <span className="shrink-0" style={{ color: backTheme.hex }}>
                              {rarityStyle.stars}
                            </span>
                          </div>

                          {/* Center Circular Double-Ring Medallion */}
                          <div className="relative z-10 my-auto flex flex-col items-center gap-2.5">
                            <div
                              className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 p-1"
                              style={{
                                borderColor: backTheme.hex,
                                boxShadow: `0 0 30px ${backTheme.glow}`,
                              }}
                            >
                              <div className="h-full w-full overflow-hidden rounded-full border border-white/20 bg-black">
                                <Image
                                  src="/logo.png"
                                  alt="GutaCrew Cards"
                                  width={96}
                                  height={96}
                                  className="h-full w-full scale-105 object-cover"
                                />
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <p className="font-display text-xs font-black uppercase tracking-[0.22em] text-white/95">
                                GUTACREW CARDS
                              </p>
                              <p className="text-[10px] text-white/60">{entry.collectionName}</p>
                            </div>
                          </div>

                          {/* Bottom Rarity Plate */}
                          <div
                            className="relative z-10 mx-2 rounded-lg border px-3 py-1.5"
                            style={{
                              borderColor: backTheme.ring,
                              background: `linear-gradient(90deg, ${backTheme.pillBg}, rgba(10,12,18,0.85), ${backTheme.pillBg})`,
                            }}
                          >
                            <div
                              className="font-mono text-[10px] font-black uppercase tracking-[0.22em]"
                              style={{ color: backTheme.hex2 }}
                            >
                              EDICIÓN {card.rarity.name}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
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
              ) : hasRealLore ? (
                <div className="relative overflow-hidden rounded-xl border border-white/12 bg-gradient-to-br from-graphite-900/90 via-obsidian/90 to-obsidian p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-crimson-300">
                      <Sparkles className="h-3 w-3" />
                      Archivo de Lore · VALORANT
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">{rawLore}</p>
                  {typeof card.metadata?.quote === "string" &&
                  card.metadata.quote.trim().length > 0 ? (
                    <p className="mt-2.5 border-l-2 border-crimson-500/70 pl-3 text-xs italic text-slate-400">
                      “{card.metadata.quote}”
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className={cn("rounded-md border border-white/10 bg-obsidian/65 p-3", !currencyInfo && "sm:col-span-2")}>
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <Layers className="h-3.5 w-3.5 text-crimson-400" />
                    Colección
                  </p>
                  <p className="mt-1 font-semibold text-white">{entry.collectionName}</p>
                </div>
                {currencyInfo ? (
                  <div className="rounded-md border border-white/10 bg-obsidian/65 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      Valor en VALORANT
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-white">
                      {currencyInfo.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {currencyInfo.obtainability}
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
                <div className="rounded-lg border border-white/10 bg-obsidian/65">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMetaCardId((prev) => (prev === entry.card.id ? null : entry.card.id))
                    }
                    className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-300 transition-colors hover:text-white"
                  >
                    <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em]">
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 text-crimson-400 transition-transform duration-200",
                          showMetadata ? "rotate-180" : "-rotate-90",
                        )}
                      />
                      {showMetadata ? "Ocultar metadatos técnicos" : "Ver metadatos técnicos"}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {metadataEntries.length} {metadataEntries.length === 1 ? "campo" : "campos"}
                    </span>
                  </button>
                  {showMetadata ? (
                    <div className="border-t border-white/10 px-3.5 py-3">
                      <div className="flex flex-wrap gap-2">
                        {metadataEntries.map(([key, value]) => (
                          <span
                            key={key}
                            className="rounded border border-white/10 bg-obsidian/90 px-2.5 py-1 font-mono text-[11px] text-slate-300"
                          >
                            <span className="text-slate-500">{key}:</span>{" "}
                            <span className="text-white">{String(value)}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
