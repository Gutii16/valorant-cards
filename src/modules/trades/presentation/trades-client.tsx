"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Check, Clock, Plus, Search, Send, Sparkles, Users, X, Zap } from "lucide-react";
import type { TradePartnerSummaryDto } from "@/app/api/v1/trades/partners/route";
import { CardArtwork } from "@/components/cards/card-artwork";
import { EmptyState, ErrorBanner } from "@/components/feedback/states";
import { TwitchAvatar } from "@/components/shared/twitch-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TacticalPanel, TacticalPanelContent, TacticalPanelHeader } from "@/components/ui/tactical-panel";
import { cn } from "@/lib/utils";
import type { CardCatalogItem } from "@/modules/cards/domain/types";
import type { InventoryCardEntry } from "@/modules/inventory/domain/types";
import type { TradeDto } from "@/modules/trades/domain/validation";

const STATUS_BADGES: Record<
  TradeDto["status"],
  { label: string; variant: "crimson" | "uncommon" | "default" | "rare" }
> = {
  PENDING: { label: "Pendiente", variant: "crimson" },
  ACCEPTED: { label: "Aceptado", variant: "uncommon" },
  REJECTED: { label: "Rechazado", variant: "default" },
  CANCELLED: { label: "Cancelado", variant: "default" },
  EXPIRED: { label: "Cancelado por inactividad", variant: "default" },
};

const RARITY_FILTERS = [
  { code: "ALL", label: "Todas" },
  { code: "LEGENDARY", label: "Legendaria" },
  { code: "EPIC", label: "Épica" },
  { code: "RARE", label: "Rara" },
  { code: "UNCOMMON", label: "Poco Común" },
  { code: "COMMON", label: "Común" },
] as const;

const RARITY_RANK: Record<string, number> = {
  LEGENDARY: 5,
  EPIC: 4,
  RARE: 3,
  UNCOMMON: 2,
  COMMON: 1,
};

export function TradesClient({
  initialTrades,
  ownedCards,
  initialRecipient,
  initialRequestedCardId,
}: {
  initialTrades: TradeDto[];
  ownedCards: InventoryCardEntry[];
  catalogCards: CardCatalogItem[];
  initialRecipient?: string;
  initialRequestedCardId?: string;
  initialRequestedCardName?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"incoming" | "outgoing" | "history" | "new">("new");

  // Step 1: Trade Partner picker
  const [partnerSearch, setPartnerSearch] = React.useState("");
  const [partners, setPartners] = React.useState<TradePartnerSummaryDto[]>([]);
  const [loadingPartners, setLoadingPartners] = React.useState(false);
  const [selectedPartner, setSelectedPartner] = React.useState<{
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null>(
    initialRecipient
      ? {
          username: initialRecipient.replace(/^@/, "").toLowerCase(),
          displayName: initialRecipient.replace(/^@/, ""),
          avatarUrl: null,
        }
      : null,
  );

  // Step 2: Offered card (from my inventory) — default to duplicates if user has any
  const hasAnyMyDupes = React.useMemo(
    () => ownedCards.some((e) => e.availableQuantity > 0 && e.duplicates > 0),
    [ownedCards],
  );
  const [offerSearch, setOfferSearch] = React.useState("");
  const [offerRarity, setOfferRarity] = React.useState<string>("ALL");
  const [offerOnlyDupes, setOfferOnlyDupes] = React.useState(hasAnyMyDupes);
  const [offeredCardId, setOfferedCardId] = React.useState(
    () =>
      ownedCards.find((e) => e.availableQuantity > 0 && e.duplicates > 0)?.card.id ??
      ownedCards.find((e) => e.availableQuantity > 0)?.card.id ??
      "",
  );

  // Step 3: Requested card (real cards owned by selectedPartner!)
  const [partnerCards, setPartnerCards] = React.useState<InventoryCardEntry[]>([]);
  const [loadingPartnerCards, setLoadingPartnerCards] = React.useState(false);
  const [partnerCardsError, setPartnerCardsError] = React.useState<string | null>(null);
  const [requestSearch, setRequestSearch] = React.useState("");
  const [requestRarity, setRequestRarity] = React.useState<string>("ALL");
  const [onlyMissingForMe, setOnlyMissingForMe] = React.useState(true);
  const [requestedCardId, setRequestedCardId] = React.useState(initialRequestedCardId ?? "");

  const [note, setNote] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const myOwnedCardIds = React.useMemo(
    () => new Set(ownedCards.map((e) => e.card.id)),
    [ownedCards],
  );

  // Fetch trade partners when on "new" tab or searching
  React.useEffect(() => {
    if (tab !== "new") return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingPartners(true);
      try {
        const q = partnerSearch.trim().replace(/^@/, "");
        const res = await fetch(
          `/api/v1/trades/partners${q ? `?search=${encodeURIComponent(q)}` : ""}`,
          { cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: { partners?: TradePartnerSummaryDto[] } };
        if (!cancelled && Array.isArray(json.data?.partners)) {
          setPartners(json.data.partners);
        }
      } catch {
        // Ignore transient search errors
      } finally {
        if (!cancelled) setLoadingPartners(false);
      }
    }, partnerSearch.trim() ? 220 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tab, partnerSearch]);

  // Fetch real available cards of the selected partner
  React.useEffect(() => {
    if (!selectedPartner) {
      setPartnerCards([]);
      setPartnerCardsError(null);
      return;
    }
    let cancelled = false;
    setLoadingPartnerCards(true);
    setPartnerCardsError(null);

    void (async () => {
      try {
        const res = await fetch(
          `/api/v1/trades/partners/${encodeURIComponent(selectedPartner.username)}/cards`,
          { cache: "no-store" },
        );
        const json = (await res.json()) as {
          data?: {
            partner: { username: string; displayName: string; avatarUrl: string | null };
            cards: InventoryCardEntry[];
          };
          error?: { message?: string };
        };
        if (cancelled) return;
        if (!res.ok || !json.data) {
          setPartnerCards([]);
          setPartnerCardsError(json.error?.message ?? "No se pudieron cargar sus cartas.");
          return;
        }
        const sorted = [...json.data.cards].sort((a, b) => {
          const aMissing = myOwnedCardIds.has(a.card.id) ? 0 : 1;
          const bMissing = myOwnedCardIds.has(b.card.id) ? 0 : 1;
          if (aMissing !== bMissing) return bMissing - aMissing;
          const rDiff =
            (RARITY_RANK[b.card.rarity.code] ?? 0) - (RARITY_RANK[a.card.rarity.code] ?? 0);
          if (rDiff !== 0) return rDiff;
          return a.card.name.localeCompare(b.card.name, "es");
        });
        setPartnerCards(sorted);
        setSelectedPartner((prev) =>
          prev && prev.username === json.data!.partner.username ? json.data!.partner : prev,
        );
        // Keep prefilled card if partner owns it, otherwise select first card
        setRequestedCardId((prevId) => {
          if (prevId && sorted.some((c) => c.card.id === prevId)) return prevId;
          return sorted[0]?.card.id ?? "";
        });
      } catch {
        if (!cancelled) {
          setPartnerCards([]);
          setPartnerCardsError("Error al cargar las cartas del usuario.");
        }
      } finally {
        if (!cancelled) setLoadingPartnerCards(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedPartner?.username, myOwnedCardIds]);

  const availableMyCards = React.useMemo(
    () =>
      ownedCards
        .filter((e) => e.availableQuantity > 0)
        .sort((a, b) => {
          const rDiff =
            (RARITY_RANK[b.card.rarity.code] ?? 0) - (RARITY_RANK[a.card.rarity.code] ?? 0);
          if (rDiff !== 0) return rDiff;
          return a.card.name.localeCompare(b.card.name, "es");
        }),
    [ownedCards],
  );

  const filteredMyCards = React.useMemo(() => {
    const q = offerSearch.trim().toLowerCase();
    return availableMyCards.filter((e) => {
      if (offerOnlyDupes && e.duplicates <= 0) return false;
      if (offerRarity !== "ALL" && e.card.rarity.code !== offerRarity) return false;
      if (!q) return true;
      return (
        e.card.name.toLowerCase().includes(q) ||
        e.card.category.name.toLowerCase().includes(q) ||
        e.card.rarity.name.toLowerCase().includes(q)
      );
    });
  }, [availableMyCards, offerSearch, offerOnlyDupes, offerRarity]);

  const filteredPartnerCards = React.useMemo(() => {
    const q = requestSearch.trim().toLowerCase();
    return partnerCards.filter((e) => {
      if (onlyMissingForMe && myOwnedCardIds.has(e.card.id)) return false;
      if (requestRarity !== "ALL" && e.card.rarity.code !== requestRarity) return false;
      if (!q) return true;
      return (
        e.card.name.toLowerCase().includes(q) ||
        e.card.category.name.toLowerCase().includes(q) ||
        e.card.rarity.name.toLowerCase().includes(q)
      );
    });
  }, [partnerCards, requestSearch, onlyMissingForMe, requestRarity, myOwnedCardIds]);

  const partnerOwnedCardIds = React.useMemo(
    () => new Set(partnerCards.map((e) => e.card.id)),
    [partnerCards],
  );

  // Smart "Match Perfecto" suggestions: my dupes they don't own <-> their cards I don't own (preferring same rarity & their dupes)
  const smartMatches = React.useMemo(() => {
    if (!selectedPartner || partnerCards.length === 0) return [];
    const myDupesForThem = availableMyCards.filter(
      (e) => e.duplicates > 0 && !partnerOwnedCardIds.has(e.card.id),
    );
    const theirCardsForMe = partnerCards
      .filter((e) => !myOwnedCardIds.has(e.card.id))
      .sort((a, b) => {
        const aDupe = a.duplicates > 0 ? 1 : 0;
        const bDupe = b.duplicates > 0 ? 1 : 0;
        if (aDupe !== bDupe) return bDupe - aDupe;
        return (RARITY_RANK[b.card.rarity.code] ?? 0) - (RARITY_RANK[a.card.rarity.code] ?? 0);
      });

    if (myDupesForThem.length === 0 || theirCardsForMe.length === 0) return [];

    const pairs: Array<{ offer: InventoryCardEntry; request: InventoryCardEntry; sameRarity: boolean }> = [];
    const usedOffers = new Set<string>();
    const usedRequests = new Set<string>();

    // First pass: exact same rarity matches
    for (const req of theirCardsForMe) {
      if (pairs.length >= 3) break;
      const match = myDupesForThem.find(
        (o) => !usedOffers.has(o.card.id) && o.card.rarity.code === req.card.rarity.code,
      );
      if (match) {
        usedOffers.add(match.card.id);
        usedRequests.add(req.card.id);
        pairs.push({ offer: match, request: req, sameRarity: true });
      }
    }

    // Second pass: fill up to 3 with best available
    if (pairs.length < 3) {
      for (const req of theirCardsForMe) {
        if (pairs.length >= 3) break;
        if (usedRequests.has(req.card.id)) continue;
        const match = myDupesForThem.find((o) => !usedOffers.has(o.card.id));
        if (match) {
          usedOffers.add(match.card.id);
          usedRequests.add(req.card.id);
          pairs.push({
            offer: match,
            request: req,
            sameRarity: match.card.rarity.code === req.card.rarity.code,
          });
        }
      }
    }

    return pairs;
  }, [selectedPartner, partnerCards, availableMyCards, partnerOwnedCardIds, myOwnedCardIds]);

  const selectedOfferedEntry = React.useMemo(
    () => availableMyCards.find((e) => e.card.id === offeredCardId) ?? null,
    [availableMyCards, offeredCardId],
  );

  const selectedRequestedEntry = React.useMemo(
    () => partnerCards.find((e) => e.card.id === requestedCardId) ?? null,
    [partnerCards, requestedCardId],
  );

  const incoming = initialTrades.filter(
    (t) => t.direction === "INCOMING" && t.status === "PENDING",
  );
  const outgoing = initialTrades.filter(
    (t) => t.direction === "OUTGOING" && t.status === "PENDING",
  );
  const history = initialTrades.filter((t) => t.status !== "PENDING");

  async function handleCreateTrade(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPartner || !offeredCardId || !requestedCardId) return;
    setBusyId("create");
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/v1/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientUsername: selectedPartner.username,
          offeredCards: [{ cardId: offeredCardId, quantity: 1 }],
          requestedCards: [{ cardId: requestedCardId, quantity: 1 }],
          note,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo crear la oferta de intercambio.");
      }
      setNote("");
      setSuccessMsg(
        `¡Oferta enviada a @${selectedPartner.displayName}! Tu carta queda reservada hasta que la acepte o rechace.`,
      );
      setTab("outgoing");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar oferta.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTradeAction(tradeId: string, action: "accept" | "reject" | "cancel") {
    setBusyId(tradeId);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/trades/${tradeId}/${action}`, { method: "POST" });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo completar la acción.");
      }
      setSuccessMsg(
        action === "accept"
          ? "¡Intercambio completado atómicamente!"
          : action === "reject"
            ? "Oferta rechazada y cartas liberadas."
            : "Oferta cancelada y cartas liberadas.",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar intercambio.");
    } finally {
      setBusyId(null);
    }
  }

  const displayedList =
    tab === "incoming" ? incoming : tab === "outgoing" ? outgoing : history;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <Badge variant="crimson">
            <ArrowLeftRight className="h-3 w-3" />
            Intercambios P2P Atómicos
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
            Centro de Intercambios
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Elige un usuario, mira las cartas que tiene disponibles (marcamos las que te faltan) y
            propón un intercambio con cualquier carta tuya.
          </p>
        </div>
        <Button type="button" onClick={() => setTab("new")}>
          <Plus className="h-4 w-4" />
          Nuevo Intercambio
        </Button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {(() => {
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        const recentExpired = initialTrades.filter(
          (t) =>
            t.status === "EXPIRED" &&
            new Date(t.resolvedAt ?? t.expiresAt).getTime() >= sevenDaysAgo,
        );
        if (recentExpired.length === 0) return null;
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/45 bg-amber-950/35 px-4 py-3 text-sm text-amber-200">
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <strong>
                  {recentExpired.length === 1
                    ? "1 intercambio cancelado por inactividad"
                    : `${recentExpired.length} intercambios cancelados por inactividad`}
                </strong>{" "}
                tras 3 días sin respuesta. Las cartas reservadas han sido devueltas automáticamente
                a tu inventario.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("history")}
              className="rounded-md border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 hover:text-white"
            >
              Ver historial
            </button>
          </div>
        );
      })()}
      {successMsg ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          {successMsg}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "new", label: "Crear Intercambio" },
          { id: "incoming", label: `Recibidas (${incoming.length})` },
          { id: "outgoing", label: `Enviadas (${outgoing.length})` },
          { id: "history", label: `Historial (${history.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={cn(
              "rounded-md border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
              tab === item.id
                ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                : "border-white/10 bg-graphite-900/60 text-slate-400 hover:border-white/25 hover:text-white",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "new" ? (
        availableMyCards.length === 0 ? (
          <EmptyState
            title="No tienes cartas disponibles para ofrecer"
            description="Abre packs primero para conseguir cartas intercambiables."
          />
        ) : (
          <form onSubmit={handleCreateTrade} className="flex flex-col gap-6">
            {/* STEP 1: Pick User */}
            <TacticalPanel>
              <TacticalPanelHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-crimson-500/20 font-mono text-xs font-black text-crimson-300">
                      1
                    </span>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                      Elige con quién intercambiar
                    </h2>
                  </div>
                  {selectedPartner ? (
                    <Badge variant="uncommon">
                      <Check className="h-3 w-3" />@{selectedPartner.displayName} seleccionado
                    </Badge>
                  ) : null}
                </div>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-4">
                <div className="relative max-w-md">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <Input
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder="Buscar usuario de Twitch (ej. gutafan)..."
                    className="pl-9"
                  />
                </div>

                {loadingPartners ? (
                  <p className="text-xs text-slate-400">Buscando coleccionistas...</p>
                ) : partners.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No se encontraron usuarios con cartas para esa búsqueda.
                  </p>
                ) : (
                  <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                    {partners.map((p) => {
                      const isSelected = selectedPartner?.username === p.username;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPartner({
                              username: p.username,
                              displayName: p.displayName,
                              avatarUrl: p.avatarUrl,
                            });
                            setRequestSearch("");
                          }}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all cursor-pointer",
                            isSelected
                              ? "border-emerald-400 bg-emerald-500/15 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                              : "border-white/10 bg-obsidian/70 hover:border-white/30 hover:bg-white/[0.04]",
                          )}
                        >
                          <TwitchAvatar
                            avatarUrl={p.avatarUrl}
                            displayName={p.displayName}
                            size="sm"
                            className="rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-white">
                              @{p.displayName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {p.uniqueCardsCount} cartas
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </TacticalPanelContent>
            </TacticalPanel>

            {/* SMART MATCHES: 1-click "Match Perfecto" suggestions */}
            {smartMatches.length > 0 && selectedPartner ? (
              <TacticalPanel className="border-emerald-500/40 bg-gradient-to-r from-emerald-950/35 via-graphite-900/90 to-crimson-950/30">
                <TacticalPanelContent className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                        <Zap className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                        Match Perfecto con @{selectedPartner.displayName}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Tus repetidas que le faltan ⇄ Sus cartas que te faltan
                    </span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {smartMatches.map((m) => {
                      const active =
                        offeredCardId === m.offer.card.id && requestedCardId === m.request.card.id;
                      return (
                        <button
                          key={`${m.offer.card.id}-${m.request.card.id}`}
                          type="button"
                          onClick={() => {
                            setOfferedCardId(m.offer.card.id);
                            setRequestedCardId(m.request.card.id);
                          }}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-all cursor-pointer",
                            active
                              ? "border-emerald-400 bg-emerald-500/15 shadow-[0_0_18px_rgba(16,185,129,0.25)]"
                              : "border-white/10 bg-obsidian/75 hover:border-emerald-400/50",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold text-crimson-200">
                              Das: {m.offer.card.name}
                            </p>
                            <p className="truncate text-[11px] font-bold text-emerald-200">
                              Recibes: {m.request.card.name}
                            </p>
                            {m.sameRarity ? (
                              <span className="mt-1 inline-block rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                                Misma rareza · {m.offer.card.rarity.name}
                              </span>
                            ) : null}
                          </div>
                          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>
                      );
                    })}
                  </div>
                </TacticalPanelContent>
              </TacticalPanel>
            ) : null}

            {/* STEP 2 & STEP 3: Visual Card Pickers Side by Side */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* STEP 2: My Card */}
              <TacticalPanel>
                <TacticalPanelHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-crimson-500/20 font-mono text-xs font-black text-crimson-300">
                        2
                      </span>
                      <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                        Tu carta (la que das)
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOfferOnlyDupes((v) => !v)}
                      className={cn(
                        "rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
                        offerOnlyDupes
                          ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                          : "border-white/15 bg-obsidian/70 text-slate-400 hover:text-white",
                      )}
                    >
                      {offerOnlyDupes ? "✓ Solo duplicadas" : "Solo duplicadas"}
                    </button>
                  </div>
                </TacticalPanelHeader>
                <TacticalPanelContent className="flex flex-col gap-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <Input
                      value={offerSearch}
                      onChange={(e) => setOfferSearch(e.target.value)}
                      placeholder="Buscar en tus cartas..."
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {RARITY_FILTERS.map((rf) => (
                      <button
                        key={rf.code}
                        type="button"
                        onClick={() => setOfferRarity(rf.code)}
                        className={cn(
                          "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer",
                          offerRarity === rf.code
                            ? "bg-crimson-500/25 text-crimson-200 ring-1 ring-crimson-400/60"
                            : "bg-obsidian/70 text-slate-400 hover:text-white",
                        )}
                      >
                        {rf.label}
                      </button>
                    ))}
                  </div>

                  {filteredMyCards.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No hay cartas con ese filtro.
                    </p>
                  ) : (
                    <div className="grid max-h-[360px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                      {filteredMyCards.slice(0, 60).map((entry) => {
                        const isSelected = offeredCardId === entry.card.id;
                        return (
                          <button
                            key={entry.card.id}
                            type="button"
                            onClick={() => setOfferedCardId(entry.card.id)}
                            className={cn(
                              "relative flex flex-col items-center rounded-xl border-2 bg-obsidian/80 p-2 text-center transition-all cursor-pointer",
                              isSelected
                                ? "border-crimson-400 bg-crimson-500/15 shadow-[0_0_24px_rgba(255,46,76,0.3)]"
                                : "border-white/10 hover:border-white/30",
                            )}
                          >
                            {isSelected ? (
                              <span className="absolute top-1.5 left-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-crimson-500 text-white">
                                <Check className="h-3 w-3" />
                              </span>
                            ) : null}
                            <span className="absolute top-1.5 right-1.5 z-10 rounded bg-obsidian/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                              x{entry.quantity}
                            </span>
                            <div
                              className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border bg-graphite-950"
                              style={{ borderColor: entry.card.rarity.colorHex }}
                            >
                              <CardArtwork
                                src={entry.card.frontImageUrl}
                                alt={entry.card.name}
                                categoryCode={entry.card.category.code}
                                rarityColorHex={entry.card.rarity.colorHex}
                                sizes="120px"
                              />
                            </div>
                            <p className="mt-1.5 w-full truncate font-display text-[11px] font-bold text-white">
                              {entry.card.name}
                            </p>
                            <p
                              className="text-[9px] font-bold uppercase tracking-wider"
                              style={{ color: entry.card.rarity.colorHex }}
                            >
                              {entry.card.rarity.name}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </TacticalPanelContent>
              </TacticalPanel>

              {/* STEP 3: Partner's Card */}
              <TacticalPanel>
                <TacticalPanelHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-black text-emerald-300">
                        3
                      </span>
                      <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                        {selectedPartner
                          ? `Cartas de @${selectedPartner.displayName}`
                          : "Carta que quieres"}
                      </h2>
                    </div>
                    {selectedPartner ? (
                      <button
                        type="button"
                        onClick={() => setOnlyMissingForMe((v) => !v)}
                        className={cn(
                          "rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
                          onlyMissingForMe
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                            : "border-white/15 bg-obsidian/70 text-slate-400 hover:text-white",
                        )}
                      >
                        {onlyMissingForMe ? "✓ Solo las que me faltan" : "Solo las que me faltan"}
                      </button>
                    ) : null}
                  </div>
                </TacticalPanelHeader>
                <TacticalPanelContent className="flex flex-col gap-3">
                  {!selectedPartner ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center text-slate-400">
                      <Users className="h-8 w-8 text-slate-600" />
                      <p className="text-xs">
                        Primero selecciona un usuario en el <strong className="text-white">Paso 1</strong>{" "}
                        para ver las cartas reales que tiene disponibles.
                      </p>
                    </div>
                  ) : loadingPartnerCards ? (
                    <p className="py-12 text-center text-xs text-slate-400">
                      Cargando cartas de @{selectedPartner.displayName}...
                    </p>
                  ) : partnerCardsError ? (
                    <ErrorBanner message={partnerCardsError} />
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <Input
                          value={requestSearch}
                          onChange={(e) => setRequestSearch(e.target.value)}
                          placeholder={`Buscar en las cartas de @${selectedPartner.displayName}...`}
                          className="h-9 pl-8 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {RARITY_FILTERS.map((rf) => (
                          <button
                            key={rf.code}
                            type="button"
                            onClick={() => setRequestRarity(rf.code)}
                            className={cn(
                              "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer",
                              requestRarity === rf.code
                                ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60"
                                : "bg-obsidian/70 text-slate-400 hover:text-white",
                            )}
                          >
                            {rf.label}
                          </button>
                        ))}
                      </div>

                      {filteredPartnerCards.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 py-8 text-center">
                          <p className="text-xs text-slate-400">
                            {onlyMissingForMe
                              ? `Ya tienes todas las cartas que @${selectedPartner.displayName} tiene disponibles (o prueba a quitar el filtro).`
                              : "No se encontraron cartas con esa búsqueda."}
                          </p>
                          {onlyMissingForMe ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setOnlyMissingForMe(false)}
                            >
                              Ver todas sus cartas ({partnerCards.length})
                            </Button>
                          ) : null}
                        </div>
                      ) : (
                        <div className="grid max-h-[360px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
                          {filteredPartnerCards.slice(0, 60).map((entry) => {
                            const isSelected = requestedCardId === entry.card.id;
                            const isMissing = !myOwnedCardIds.has(entry.card.id);
                            return (
                              <button
                                key={entry.card.id}
                                type="button"
                                onClick={() => setRequestedCardId(entry.card.id)}
                                className={cn(
                                  "relative flex flex-col items-center rounded-xl border-2 bg-obsidian/80 p-2 text-center transition-all cursor-pointer",
                                  isSelected
                                    ? "border-emerald-400 bg-emerald-500/15 shadow-[0_0_24px_rgba(16,185,129,0.3)]"
                                    : "border-white/10 hover:border-white/30",
                                )}
                              >
                                {isSelected ? (
                                  <span className="absolute top-1.5 left-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-obsidian">
                                    <Check className="h-3 w-3" />
                                  </span>
                                ) : null}
                                {isMissing ? (
                                  <span className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[8px] font-black uppercase text-obsidian">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    TE FALTA
                                  </span>
                                ) : (
                                  <span className="absolute top-1.5 right-1.5 z-10 rounded bg-obsidian/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-300">
                                    x{entry.quantity}
                                  </span>
                                )}
                                <div
                                  className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border bg-graphite-950"
                                  style={{ borderColor: entry.card.rarity.colorHex }}
                                >
                                  <CardArtwork
                                    src={entry.card.frontImageUrl}
                                    alt={entry.card.name}
                                    categoryCode={entry.card.category.code}
                                    rarityColorHex={entry.card.rarity.colorHex}
                                    sizes="120px"
                                  />
                                </div>
                                <p className="mt-1.5 w-full truncate font-display text-[11px] font-bold text-white">
                                  {entry.card.name}
                                </p>
                                <p
                                  className="text-[9px] font-bold uppercase tracking-wider"
                                  style={{ color: entry.card.rarity.colorHex }}
                                >
                                  {entry.card.rarity.name}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </TacticalPanelContent>
              </TacticalPanel>
            </div>

            {/* FINAL SUMMARY BAR: Side-by-side preview + Send */}
            <TacticalPanel className="border-crimson-500/40 bg-graphite-900/95">
              <TacticalPanelContent className="flex flex-col gap-4 p-5">
                <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
                  <div className="flex items-center gap-3.5 rounded-lg border border-crimson-500/30 bg-obsidian/80 p-3">
                    {selectedOfferedEntry ? (
                      <>
                        <div
                          className="relative flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-graphite-950"
                          style={{ borderColor: selectedOfferedEntry.card.rarity.colorHex }}
                        >
                          <CardArtwork
                            src={selectedOfferedEntry.card.frontImageUrl}
                            alt={selectedOfferedEntry.card.name}
                            categoryCode={selectedOfferedEntry.card.category.code}
                            rarityColorHex={selectedOfferedEntry.card.rarity.colorHex}
                            sizes="64px"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-crimson-300">
                            Tú das
                          </p>
                          <p className="mt-0.5 truncate font-display text-sm font-black text-white">
                            {selectedOfferedEntry.card.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {selectedOfferedEntry.card.category.name} ·{" "}
                            <span style={{ color: selectedOfferedEntry.card.rarity.colorHex }}>
                              {selectedOfferedEntry.card.rarity.name}
                            </span>
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">Elige tu carta en el Paso 2.</p>
                    )}
                  </div>

                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-obsidian text-crimson-300 shadow-[0_0_16px_rgba(255,46,76,0.25)]">
                      <ArrowLeftRight className="h-4 w-4" />
                    </div>
                    {selectedOfferedEntry && selectedRequestedEntry ? (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider",
                          (RARITY_RANK[selectedOfferedEntry.card.rarity.code] ?? 0) ===
                            (RARITY_RANK[selectedRequestedEntry.card.rarity.code] ?? 0)
                            ? "bg-emerald-500/20 text-emerald-300"
                            : (RARITY_RANK[selectedOfferedEntry.card.rarity.code] ?? 0) >
                                (RARITY_RANK[selectedRequestedEntry.card.rarity.code] ?? 0)
                              ? "bg-amber-500/20 text-amber-200"
                              : "bg-sky-500/20 text-sky-200",
                        )}
                      >
                        {(RARITY_RANK[selectedOfferedEntry.card.rarity.code] ?? 0) ===
                        (RARITY_RANK[selectedRequestedEntry.card.rarity.code] ?? 0)
                          ? "Misma rareza"
                          : (RARITY_RANK[selectedOfferedEntry.card.rarity.code] ?? 0) >
                              (RARITY_RANK[selectedRequestedEntry.card.rarity.code] ?? 0)
                            ? "Oferta generosa"
                            : "Pides superior"}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3.5 rounded-lg border border-emerald-500/30 bg-obsidian/80 p-3">
                    {selectedRequestedEntry && selectedPartner ? (
                      <>
                        <div
                          className="relative flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-graphite-950"
                          style={{ borderColor: selectedRequestedEntry.card.rarity.colorHex }}
                        >
                          <CardArtwork
                            src={selectedRequestedEntry.card.frontImageUrl}
                            alt={selectedRequestedEntry.card.name}
                            categoryCode={selectedRequestedEntry.card.category.code}
                            rarityColorHex={selectedRequestedEntry.card.rarity.colorHex}
                            sizes="64px"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                            Recibes de @{selectedPartner.displayName}
                          </p>
                          <p className="mt-0.5 truncate font-display text-sm font-black text-white">
                            {selectedRequestedEntry.card.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {selectedRequestedEntry.card.category.name} ·{" "}
                            <span style={{ color: selectedRequestedEntry.card.rarity.colorHex }}>
                              {selectedRequestedEntry.card.rarity.name}
                            </span>
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Elige un usuario y su carta en los Pasos 1 y 3.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nota opcional para el destinatario..."
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    size="lg"
                    disabled={
                      busyId === "create" ||
                      !selectedPartner ||
                      !selectedOfferedEntry ||
                      !selectedRequestedEntry
                    }
                    className="shrink-0"
                  >
                    <Send className="h-4 w-4" />
                    {busyId === "create" ? "Enviando..." : "Enviar Oferta"}
                  </Button>
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          </form>
        )
      ) : displayedList.length === 0 ? (
        <EmptyState
          title="No hay intercambios en esta sección"
          description="Cuando recibas o envíes ofertas de intercambio aparecerán aquí con su estado en tiempo real."
        />
      ) : (
        <div className="grid gap-4">
          {displayedList.map((trade) => {
            const statusMeta = STATUS_BADGES[trade.status];
            const isBusy = busyId === trade.id;

            return (
              <TacticalPanel key={trade.id}>
                <TacticalPanelContent className="flex flex-col gap-5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <TwitchAvatar
                        avatarUrl={
                          trade.direction === "INCOMING"
                            ? trade.initiator.avatarUrl
                            : trade.recipient.avatarUrl
                        }
                        displayName={
                          trade.direction === "INCOMING"
                            ? trade.initiator.displayName
                            : trade.recipient.displayName
                        }
                        size="xs"
                        className="rounded-md"
                      />
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      <span className="text-sm font-semibold text-white">
                        {trade.direction === "INCOMING"
                          ? `De @${trade.initiator.username}`
                          : `Para @${trade.recipient.username}`}
                      </span>
                    </div>
                    {trade.status === "EXPIRED" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300">
                        <Clock className="h-3.5 w-3.5" />
                        Cancelado por inactividad (3 días sin respuesta · cartas devueltas)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                        <Clock className="h-3.5 w-3.5" />
                        Expira: {new Date(trade.expiresAt).toLocaleString("es-ES")}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Ofrece @{trade.initiator.username}
                      </p>
                      <ul className="mt-2.5 flex flex-col gap-2.5">
                        {trade.offeredCards.map((item) => (
                          <li
                            key={item.cardId}
                            className="flex items-center justify-between gap-3 text-sm text-white"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className="relative flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-graphite-950"
                                style={{ borderColor: item.rarityColorHex }}
                              >
                                <CardArtwork
                                  src={item.frontImageUrl}
                                  alt={item.name}
                                  categoryCode={item.categoryCode}
                                  rarityColorHex={item.rarityColorHex}
                                  sizes="44px"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate font-semibold text-white">{item.name}</p>
                                  {trade.direction === "INCOMING" &&
                                  !myOwnedCardIds.has(item.cardId) ? (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-black uppercase text-obsidian">
                                      <Sparkles className="h-2.5 w-2.5" />
                                      ¡NUEVA PARA TI!
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  {item.categoryName} ·{" "}
                                  <span style={{ color: item.rarityColorHex }}>
                                    {item.rarityName}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono font-bold text-crimson-300">
                              x{item.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Solicita a @{trade.recipient.username}
                      </p>
                      <ul className="mt-2.5 flex flex-col gap-2.5">
                        {trade.requestedCards.map((item) => (
                          <li
                            key={item.cardId}
                            className="flex items-center justify-between gap-3 text-sm text-white"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className="relative flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-graphite-950"
                                style={{ borderColor: item.rarityColorHex }}
                              >
                                <CardArtwork
                                  src={item.frontImageUrl}
                                  alt={item.name}
                                  categoryCode={item.categoryCode}
                                  rarityColorHex={item.rarityColorHex}
                                  sizes="44px"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate font-semibold text-white">{item.name}</p>
                                  {trade.direction === "INCOMING" &&
                                  !myOwnedCardIds.has(item.cardId) ? (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-black uppercase text-obsidian">
                                      <Sparkles className="h-2.5 w-2.5" />
                                      ¡NUEVA PARA TI!
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  {item.categoryName} ·{" "}
                                  <span style={{ color: item.rarityColorHex }}>
                                    {item.rarityName}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono font-bold text-emerald-300">
                              x{item.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {trade.note ? (
                    <p className="text-xs italic text-slate-400">&ldquo;{trade.note}&rdquo;</p>
                  ) : null}

                  {trade.status === "PENDING" ? (
                    <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                      {trade.direction === "INCOMING" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleTradeAction(trade.id, "accept")}
                          >
                            <Check className="h-4 w-4" />
                            Aceptar Intercambio
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isBusy}
                            onClick={() => handleTradeAction(trade.id, "reject")}
                          >
                            <X className="h-4 w-4" />
                            Rechazar
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => handleTradeAction(trade.id, "cancel")}
                        >
                          <X className="h-4 w-4" />
                          Cancelar Oferta
                        </Button>
                      )}
                    </div>
                  ) : null}
                </TacticalPanelContent>
              </TacticalPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
