"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Check, Clock, Plus, Send, X } from "lucide-react";
import { EmptyState, ErrorBanner } from "@/components/feedback/states";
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
  EXPIRED: { label: "Expirado", variant: "default" },
};

export function TradesClient({
  initialTrades,
  ownedCards,
  catalogCards,
  initialRecipient,
  initialRequestedCardId,
  initialRequestedCardName,
}: {
  initialTrades: TradeDto[];
  ownedCards: InventoryCardEntry[];
  catalogCards: CardCatalogItem[];
  initialRecipient?: string;
  initialRequestedCardId?: string;
  initialRequestedCardName?: string;
}) {
  const router = useRouter();
  const hasPrefill = Boolean(initialRecipient || initialRequestedCardId);
  const [tab, setTab] = React.useState<"incoming" | "outgoing" | "history" | "new">(
    hasPrefill ? "new" : "incoming",
  );
  const [recipientUsername, setRecipientUsername] = React.useState(initialRecipient ?? "");
  const [offeredCardId, setOfferedCardId] = React.useState(ownedCards[0]?.card.id ?? "");
  const [requestedCardId, setRequestedCardId] = React.useState(
    initialRequestedCardId || catalogCards[0]?.id || "",
  );
  const [note, setNote] = React.useState("");

  const requestableCatalogCards = React.useMemo(() => {
    if (!initialRequestedCardId) return catalogCards;
    if (catalogCards.some((c) => c.id === initialRequestedCardId)) return catalogCards;
    const synthetic: CardCatalogItem = {
      id: initialRequestedCardId,
      code: "SELECTED",
      name: initialRequestedCardName || "Carta seleccionada del álbum",
      description: "",
      subcategory: null,
      frontImageUrl: "/placeholders/card-emblem.svg",
      backImageUrl: null,
      season: "S01",
      publishedAt: new Date().toISOString(),
      countsForMainAlbum: true,
      metadata: {},
      category: { id: "", code: "PLAYER_CARDS", name: "Del álbum", icon: "layers" },
      rarity: {
        id: "",
        code: "RARE",
        name: "Seleccionada",
        rankOrder: 3,
        colorHex: "#FF2E4C",
        effectStyle: "none",
      },
    };
    return [synthetic, ...catalogCards];
  }, [catalogCards, initialRequestedCardId, initialRequestedCardName]);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const incoming = initialTrades.filter(
    (t) => t.direction === "INCOMING" && t.status === "PENDING",
  );
  const outgoing = initialTrades.filter(
    (t) => t.direction === "OUTGOING" && t.status === "PENDING",
  );
  const history = initialTrades.filter((t) => t.status !== "PENDING");

  async function handleCreateTrade(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!offeredCardId || !requestedCardId) return;
    setBusyId("create");
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/v1/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientUsername: recipientUsername.replace(/^@/, "").trim(),
          offeredCards: [{ cardId: offeredCardId, quantity: 1 }],
          requestedCards: [{ cardId: requestedCardId, quantity: 1 }],
          note,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo crear la oferta de intercambio.");
      }
      setRecipientUsername("");
      setNote("");
      setSuccessMsg("Oferta de intercambio enviada y carta reservada en escrow.");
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
            Intercambia duplicados con miembros de GutaCrew. Las cartas ofrecidas quedan protegidas
            en reserva hasta resolverse o expirar.
          </p>
        </div>
        <Button type="button" onClick={() => setTab("new")}>
          <Plus className="h-4 w-4" />
          Nueva Oferta
        </Button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {successMsg ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          {successMsg}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "incoming", label: `Recibidas (${incoming.length})` },
          { id: "outgoing", label: `Enviadas (${outgoing.length})` },
          { id: "history", label: `Historial (${history.length})` },
          { id: "new", label: "Crear Oferta" },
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
        <TacticalPanel>
          <TacticalPanelHeader>
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
              Proponer Intercambio
            </h2>
            <p className="text-xs text-slate-400">
              Selecciona un usuario de Twitch registrado, una carta disponible de tu inventario y la
              carta que solicitas a cambio.
            </p>
          </TacticalPanelHeader>
          <TacticalPanelContent>
            {ownedCards.length === 0 ? (
              <EmptyState
                title="No tienes cartas disponibles para ofrecer"
                description="Abre packs primero para conseguir cartas y duplicados intercambiables."
              />
            ) : (
              <form onSubmit={handleCreateTrade} className="grid gap-5 md:grid-cols-2">
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label
                    htmlFor="trade-recipient"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Usuario destinatario (Twitch username)
                  </label>
                  <Input
                    id="trade-recipient"
                    required
                    value={recipientUsername}
                    onChange={(e) => setRecipientUsername(e.target.value)}
                    placeholder="ej. gutafan"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="trade-offer"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Carta que ofreces (de tu inventario)
                  </label>
                  <select
                    id="trade-offer"
                    value={offeredCardId}
                    onChange={(e) => setOfferedCardId(e.target.value)}
                    className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                  >
                    {ownedCards.map((entry) => (
                      <option key={entry.card.id} value={entry.card.id}>
                        {entry.card.name} ({entry.card.rarity.name}) — x{entry.quantity} (dup:{" "}
                        {entry.duplicates})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="trade-request"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Carta que solicitas
                  </label>
                  <select
                    id="trade-request"
                    value={requestedCardId}
                    onChange={(e) => setRequestedCardId(e.target.value)}
                    className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                  >
                    {requestableCatalogCards.map((card) => (
                      <option key={card.id} value={card.id}>
                        {card.name} ({card.rarity.name} · {card.category.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2 md:col-span-2">
                  <label
                    htmlFor="trade-note"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-300"
                  >
                    Nota opcional ({note.length}/300)
                  </label>
                  <Input
                    id="trade-note"
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Mensaje para el destinatario..."
                  />
                </div>

                <div className="md:col-span-2">
                  <Button type="submit" disabled={busyId === "create"}>
                    <Send className="h-4 w-4" />
                    {busyId === "create" ? "Enviando..." : "Enviar Oferta de Intercambio"}
                  </Button>
                </div>
              </form>
            )}
          </TacticalPanelContent>
        </TacticalPanel>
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
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      <span className="text-sm font-semibold text-white">
                        {trade.direction === "INCOMING"
                          ? `De @${trade.initiator.username}`
                          : `Para @${trade.recipient.username}`}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      Expira: {new Date(trade.expiresAt).toLocaleString("es-ES")}
                    </span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-white/10 bg-obsidian/70 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Ofrece @{trade.initiator.username}
                      </p>
                      <ul className="mt-2.5 flex flex-col gap-2">
                        {trade.offeredCards.map((item) => (
                          <li
                            key={item.cardId}
                            className="flex items-center justify-between text-sm text-white"
                          >
                            <span>
                              {item.name}{" "}
                              <span className="text-xs text-slate-400">({item.rarityName})</span>
                            </span>
                            <span className="font-mono font-bold text-crimson-300">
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
                      <ul className="mt-2.5 flex flex-col gap-2">
                        {trade.requestedCards.map((item) => (
                          <li
                            key={item.cardId}
                            className="flex items-center justify-between text-sm text-white"
                          >
                            <span>
                              {item.name}{" "}
                              <span className="text-xs text-slate-400">({item.rarityName})</span>
                            </span>
                            <span className="font-mono font-bold text-emerald-300">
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
