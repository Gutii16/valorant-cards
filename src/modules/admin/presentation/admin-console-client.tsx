"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  Award,
  CalendarClock,
  Check,
  Coins,
  ExternalLink,
  FileSearch,
  FolderKanban,
  Gift,
  Layers,
  LayoutDashboard,
  PackageOpen,
  Percent,
  Receipt,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  Tv,
  Upload,
  Users,
  Wrench,
} from "lucide-react";
import type { AdminLiveAnalyticsDto } from "@/app/api/v1/admin/analytics/live/route";
import { CommunityRoleBadge } from "@/components/users/community-badge";
import { ErrorBanner } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TacticalPanel, TacticalPanelContent, TacticalPanelHeader } from "@/components/ui/tactical-panel";
import type { MaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { cn } from "@/lib/utils";
import {
  CREATOR_LINKS_SETTING_KEY,
  parseCreatorCommunityConfig,
  sanitizeHttpsUrl,
} from "@/lib/creator-config";
import type { getAdminOverviewSnapshot } from "@/modules/admin/infrastructure/admin.repository";

type AdminSnapshot = Awaited<ReturnType<typeof getAdminOverviewSnapshot>>;

type AdminSection =
  | "dashboard"
  | "analytics"
  | "users"
  | "cards"
  | "categories"
  | "collections"
  | "rarities"
  | "packs"
  | "economy"
  | "transactions"
  | "trades"
  | "events"
  | "achievements"
  | "twitch"
  | "settings"
  | "audit";

const NAV_SECTIONS: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "analytics", label: "En Vivo / Analíticas", icon: Activity },
  { id: "users", label: "Usuarios", icon: Users },
  { id: "cards", label: "Cartas", icon: Sparkles },
  { id: "categories", label: "Categorías", icon: FolderKanban },
  { id: "collections", label: "Colecciones", icon: Layers },
  { id: "rarities", label: "Rarezas y Prob.", icon: Percent },
  { id: "packs", label: "Packs", icon: PackageOpen },
  { id: "economy", label: "Economía / Premios", icon: Coins },
  { id: "transactions", label: "Transacciones", icon: Receipt },
  { id: "trades", label: "Intercambios", icon: ArrowLeftRight },
  { id: "events", label: "Eventos", icon: CalendarClock },
  { id: "achievements", label: "Logros", icon: Award },
  { id: "twitch", label: "Twitch EventSub", icon: Tv },
  { id: "settings", label: "Configuración", icon: Settings },
  { id: "audit", label: "Auditoría", icon: FileSearch },
];

export function AdminConsoleClient({
  adminName,
  snapshot,
  initialMaintenance,
}: {
  adminName: string;
  snapshot: AdminSnapshot;
  initialMaintenance?: MaintenanceModeConfig;
}) {
  const router = useRouter();
  const [section, setSection] = React.useState<AdminSection>("dashboard");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  // Card create form state
  const [cardCode, setCardCode] = React.useState("");
  const [cardName, setCardName] = React.useState("");
  const [cardDesc, setCardDesc] = React.useState("");
  const [cardCategoryId, setCardCategoryId] = React.useState(snapshot.categories[0]?.id ?? "");
  const [cardRarityId, setCardRarityId] = React.useState(snapshot.rarities[0]?.id ?? "");
  const [cardCollectionId, setCardCollectionId] = React.useState(snapshot.collections[0]?.id ?? "");
  const [cardImageUrl, setCardImageUrl] = React.useState("/placeholders/card-emblem.svg");

  // Rarity weights state
  const [rarityWeights, setRarityWeights] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(snapshot.rarities.map((r) => [r.id, r.defaultWeightBps])),
  );
  const [rarityReason, setRarityReason] = React.useState("");

  // Economy & reward form state
  const [econUser, setEconUser] = React.useState("");
  const [econAmount, setEconAmount] = React.useState("100");
  const [econReason, setEconReason] = React.useState("");
  const [grantUser, setGrantUser] = React.useState("");
  const [grantCardId, setGrantCardId] = React.useState(snapshot.cards[0]?.id ?? "");
  const [grantQty, setGrantQty] = React.useState("1");
  const [grantReason, setGrantReason] = React.useState("");

  // Grant packs / GutoCredits to selected users state
  const [userSearch, setUserSearch] = React.useState("");
  const [selectedGiftUserIds, setSelectedGiftUserIds] = React.useState<Set<string>>(() => new Set());
  const [giftMode, setGiftMode] = React.useState<"packs" | "credits">("packs");
  const [giftPackCode, setGiftPackCode] = React.useState<string>("BASIC_PACK");
  const [giftPackQty, setGiftPackQty] = React.useState("1");
  const [giftCreditsAmount, setGiftCreditsAmount] = React.useState("500");
  const [giftPackReason, setGiftPackReason] = React.useState("Regalo de @gutaardo16_");

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return snapshot.users;
    return snapshot.users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.twitchId.toLowerCase().includes(q),
    );
  }, [snapshot.users, userSearch]);

  // Pack create form state
  const [packCode, setPackCode] = React.useState("");
  const [packName, setPackName] = React.useState("");
  const [packType, setPackType] = React.useState("SPECIAL_PACK");
  const [packCardsCount, setPackCardsCount] = React.useState("5");
  const [packCost, setPackCost] = React.useState("300");

  // Category & Collection forms
  const [catCode, setCatCode] = React.useState("");
  const [catName, setCatName] = React.useState("");
  const [colSlug, setColSlug] = React.useState("");
  const [colName, setColName] = React.useState("");

  // Event & Achievement forms
  const [evSlug, setEvSlug] = React.useState("");
  const [evName, setEvName] = React.useState("");
  const [evRewardGc, setEvRewardGc] = React.useState("200");
  const [achCode, setAchCode] = React.useState("");
  const [achName, setAchName] = React.useState("");
  const [achThreshold, setAchThreshold] = React.useState("10");

  // Creator PayPal & Social Links form state
  const initialCreatorLinks = React.useMemo(() => {
    const row = snapshot.settings.find((s) => s.key === CREATOR_LINKS_SETTING_KEY);
    return parseCreatorCommunityConfig(row?.value);
  }, [snapshot.settings]);
  const [paypalEnabled, setPaypalEnabled] = React.useState(initialCreatorLinks.paypalEnabled);
  const [paypalUrl, setPaypalUrl] = React.useState(initialCreatorLinks.paypalUrl);
  const [paypalMessage, setPaypalMessage] = React.useState(initialCreatorLinks.paypalMessage);
  const [twitchUrl, setTwitchUrl] = React.useState(initialCreatorLinks.twitchUrl);
  const [instagramUrl, setInstagramUrl] = React.useState(initialCreatorLinks.instagramUrl);
  const [tiktokUrl, setTiktokUrl] = React.useState(initialCreatorLinks.tiktokUrl);
  const [twitterUrl, setTwitterUrl] = React.useState(initialCreatorLinks.twitterUrl);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = React.useState<string | null>(null);
  const [copiedObsKey, setCopiedObsKey] = React.useState<
    "packs" | "packs-3" | "packs-4" | "packs-5-6" | "pulls" | "goal" | "all" | null
  >(null);

  const obsOverlayToken = React.useMemo(() => {
    const row = snapshot.settings.find((s) => s.key === "obs_overlay_token");
    return typeof row?.value === "string" ? row.value : "";
  }, [snapshot.settings]);

  const obsOverlaysConfig = React.useMemo(() => {
    const row = snapshot.settings.find((s) => s.key === "obs_overlays_config");
    const raw =
      row?.value && typeof row.value === "object"
        ? (row.value as Record<string, unknown>)
        : null;
    const rawTarget = typeof raw?.goalTarget === "number" ? raw.goalTarget : Number(raw?.goalTarget);
    const goalTarget = Number.isFinite(rawTarget)
      ? Math.max(5, Math.min(1000, Math.round(rawTarget)))
      : 50;
    const goalReward =
      typeof raw?.goalReward === "string" && raw.goalReward.trim().length > 0
        ? raw.goalReward.trim()
        : "2 PACKS IMMORTAL + 1 RADIANTE";
    const goalResetAt =
      typeof raw?.goalResetAt === "string" && !Number.isNaN(Date.parse(raw.goalResetAt))
        ? raw.goalResetAt
        : null;
    return {
      enabled: typeof raw?.enabled === "boolean" ? raw.enabled : true,
      packsEnabled: typeof raw?.packsEnabled === "boolean" ? raw.packsEnabled : true,
      pullsEnabled: typeof raw?.pullsEnabled === "boolean" ? raw.pullsEnabled : true,
      goalEnabled: typeof raw?.goalEnabled === "boolean" ? raw.goalEnabled : true,
      goalTarget,
      goalReward,
      goalResetAt,
    };
  }, [snapshot.settings]);

  const [goalTargetInput, setGoalTargetInput] = React.useState(String(obsOverlaysConfig.goalTarget));
  const [goalRewardInput, setGoalRewardInput] = React.useState(obsOverlaysConfig.goalReward);

  React.useEffect(() => {
    setGoalTargetInput(String(obsOverlaysConfig.goalTarget));
    setGoalRewardInput(obsOverlaysConfig.goalReward);
  }, [obsOverlaysConfig.goalTarget, obsOverlaysConfig.goalReward]);

  function updateObsOverlaysConfig(
    patch: Partial<{
      enabled: boolean;
      packsEnabled: boolean;
      pullsEnabled: boolean;
      goalEnabled: boolean;
      goalTarget: number;
      goalReward: string;
      goalResetAt: string | null;
    }>,
    reason: string,
    successMessage: string,
  ) {
    const nextConfig = { ...obsOverlaysConfig, ...patch };
    void runAdminRequest(
      "/api/v1/admin/settings",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "obs_overlays_config",
          value: nextConfig,
          description: "Estado y configuración de los overlays OBS (global, sobres, alertas y meta).",
          reason,
        }),
      },
      successMessage,
    );
  }

  function triggerObsTestEvent(
    kind: "pack_opening" | "card_pull" | "twitch_reward",
    packCardCount: 3 | 4 | 5 | 6 = 3,
  ) {
    const nowIso = new Date().toISOString();
    const testId = `test-${kind}-${packCardCount}-${Date.now()}`;
    const samplePackCards = [
      {
        code: "VAL-AGT-001",
        name: "Brimstone",
        categoryCode: "AGENT",
        categoryName: "Agentes",
        rarityCode: "COMMON",
        rarityName: "Común",
        rarityColorHex: "#94A3B8",
        wasNewDiscovery: false,
        frontImageUrl:
          "https://media.valorant-api.com/agents/9f0d8ba9-4140-b941-57d3-a7ad57c6b417/fullportrait.png",
      },
      {
        code: "VAL-AGT-002",
        name: "Phoenix",
        categoryCode: "AGENT",
        categoryName: "Agentes",
        rarityCode: "UNCOMMON",
        rarityName: "Poco Común",
        rarityColorHex: "#10B981",
        wasNewDiscovery: true,
        frontImageUrl:
          "https://media.valorant-api.com/agents/eb93336a-449b-9c1b-0a54-a891f7921d69/fullportrait.png",
      },
      {
        code: "VAL-SPR-011",
        name: "¡Revíveme, Jett!",
        categoryCode: "SPRAY",
        categoryName: "Grafitis",
        rarityCode: "RARE",
        rarityName: "Rara",
        rarityColorHex: "#38BDF8",
        wasNewDiscovery: false,
        frontImageUrl:
          "https://media.valorant-api.com/sprays/0acc3505-4e1a-7d1f-2340-90b199ab81f4/fulltransparenticon.png",
      },
      {
        code: "VAL-AGT-003",
        name: "Sage",
        categoryCode: "AGENT",
        categoryName: "Agentes",
        rarityCode: "RARE",
        rarityName: "Rara",
        rarityColorHex: "#38BDF8",
        wasNewDiscovery: true,
        frontImageUrl:
          "https://media.valorant-api.com/agents/569fdd95-4d10-43ab-ca70-79becc718b46/fullportrait.png",
      },
      {
        code: "VAL-SKN-084",
        name: "Kuronami no Yaiba",
        categoryCode: "SKIN",
        categoryName: "Skins",
        rarityCode: "EPIC",
        rarityName: "Épica",
        rarityColorHex: "#A855F7",
        wasNewDiscovery: true,
        frontImageUrl:
          "https://media.valorant-api.com/weaponskinchromas/31a9b6a5-4c0b-f7bc-f2a6-a8b5eeffb898/fullrender.png",
      },
      {
        code: "VAL-AGT-013",
        name: "Jett",
        categoryCode: "AGENT",
        categoryName: "Agentes",
        rarityCode: "LEGENDARY",
        rarityName: "Legendaria",
        rarityColorHex: "#F59E0B",
        wasNewDiscovery: true,
        frontImageUrl:
          "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
      },
    ];
    const packMetaByCount: Record<
      3 | 4 | 5 | 6,
      { packCode: string; packName: string; packImageUrl: string }
    > = {
      3: {
        packCode: "RADIANT_PACK",
        packName: "Pack Top 1 Radiante",
        packImageUrl: "/packs/radiant-pack.jpg",
      },
      4: {
        packCode: "LEGENDARY_PACK",
        packName: "Pack Sangre Inmortal",
        packImageUrl: "/packs/legendary-pack.jpg",
      },
      5: {
        packCode: "PREMIUM_PACK",
        packName: "Pack División Platino",
        packImageUrl: "/packs/premium-pack.jpg",
      },
      6: {
        packCode: "EVENT_PACK",
        packName: "Pack Ascenso GutaCrew",
        packImageUrl: "/packs/event-pack.jpg",
      },
    };
    const selectedPackMeta = packMetaByCount[packCardCount];
    const selectedCards = samplePackCards.slice(samplePackCards.length - packCardCount).map((c, idx) => ({
      ...c,
      itemId: `${testId}-${idx + 1}`,
      slotIndex: idx,
    }));

    const event =
      kind === "pack_opening"
        ? {
          kind: "pack_opening",
          id: testId,
          openedAt: nowIso,
          collectorDisplayName: "gutaardo16_",
          collectorUsername: "gutaardo16_",
          collectorAvatarUrl: null,
          packCode: selectedPackMeta.packCode,
          packName: selectedPackMeta.packName,
          packImageUrl: selectedPackMeta.packImageUrl,
          source: "ADMIN_TEST",
          cards: selectedCards,
        }
        : kind === "card_pull"
          ? {
            kind: "card_pull",
            id: testId,
            openedAt: nowIso,
            collectorDisplayName: "gutaardo16_",
            collectorUsername: "gutaardo16_",
            packName: "Pack Top 1 Radiante",
            source: "ADMIN_TEST",
            wasNewDiscovery: true,
            card: {
              code: "VAL-AGT-013",
              name: "Jett",
              categoryCode: "AGENT",
              categoryName: "Agentes",
              rarityCode: "LEGENDARY",
              rarityName: "Legendaria",
              rarityColorHex: "#F59E0B",
              frontImageUrl:
                "https://media.valorant-api.com/agents/add6443a-41bd-e414-f6ad-e58d267f4e95/fullportrait.png",
            },
          }
          : {
            kind: "twitch_reward",
            id: testId,
            createdAt: nowIso,
            collectorDisplayName: "gutaardo16_",
            collectorUsername: "gutaardo16_",
            source: "TWITCH_SUB",
            packsCount: 2,
            label: "5 Subs regaladas · 2 Packs Élite",
            isElite: true,
          };

    void runAdminRequest(
      "/api/v1/admin/settings",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "obs_overlay_test_event",
          value: { createdAt: nowIso, event },
          description: "Último evento de prueba disparado desde el panel Admin para OBS.",
          reason: `Prueba de overlay OBS (${kind})`,
        }),
      },
      "Evento de prueba enviado a OBS (aparecerá en 1-2 segundos).",
    );
  }

  const obsPacksOverlayUrl = obsOverlayToken
    ? `https://cards.gutacrew.com/overlay/packs?token=${obsOverlayToken}`
    : "";
  const obsPullsOverlayUrl = obsOverlayToken
    ? `https://cards.gutacrew.com/overlay/pulls?token=${obsOverlayToken}`
    : "";
  const obsGoalOverlayUrl = obsOverlayToken
    ? `https://cards.gutacrew.com/overlay/goal?token=${obsOverlayToken}`
    : "";
  const obsOverlayUrl = obsOverlayToken
    ? `https://cards.gutacrew.com/overlay?token=${obsOverlayToken}`
    : "";

  const initialDiscordWebhook = React.useMemo(() => {
    const row = snapshot.settings.find((s) => s.key === "discord_webhook_url");
    return typeof row?.value === "string" ? row.value : "";
  }, [snapshot.settings]);
  const [discordWebhookUrl, setDiscordWebhookUrl] = React.useState(initialDiscordWebhook);

  async function runAdminRequest(
    url: string,
    options: RequestInit,
    successMessage: string,
  ): Promise<boolean> {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(url, options);
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "La operación administrativa falló.");
      }
      setFeedback(successMessage);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "cards");
      const res = await fetch("/api/v1/admin/uploads/image", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        data?: { publicUrl: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? "Error al subir imagen.");
      }
      setCardImageUrl(json.data.publicUrl);
      setFeedback("Imagen validada por magic bytes y subida a Supabase Storage.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error en la subida.");
    } finally {
      setBusy(false);
    }
  }

  const maintenanceSetting = snapshot.settings.find((s) => s.key === "maintenance_mode")?.value as
    | {
      enabled?: boolean;
      onlyWhenLive?: boolean;
      closeTimerEnabled?: boolean;
      closeAtTime?: string;
      message?: string;
    }
    | undefined;
  const [maintenanceEnabled, setMaintenanceEnabled] = React.useState(
    maintenanceSetting?.enabled === true,
  );
  const [onlyWhenLive, setOnlyWhenLive] = React.useState(
    maintenanceSetting?.onlyWhenLive === true,
  );
  const [closeTimerEnabled, setCloseTimerEnabled] = React.useState(
    maintenanceSetting?.closeTimerEnabled !== false,
  );
  const [closeAtTime, setCloseAtTime] = React.useState(
    maintenanceSetting?.closeAtTime || "23:59",
  );
  const [maintenanceMsg] = React.useState(
    maintenanceSetting?.message ||
    "Estamos actualizando GUTACREW CARDS | VALORANT FAN COLLECTION con nuevas mejoras. ¡Volvemos enseguida!",
  );
  const [effectiveClosed, setEffectiveClosed] = React.useState(
    initialMaintenance?.enabled ?? maintenanceSetting?.enabled === true,
  );
  const [effectiveReason, setEffectiveReason] = React.useState<
    MaintenanceModeConfig["reason"]
  >(initialMaintenance?.reason ?? (maintenanceSetting?.enabled ? "MANUAL" : null));

  async function saveMaintenanceSettings(
    next: {
      enabled: boolean;
      onlyWhenLive: boolean;
      closeTimerEnabled: boolean;
      closeAtTime: string;
      reopenToday?: boolean;
    },
    successMessage: string,
  ): Promise<boolean> {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...next, message: maintenanceMsg }),
      });
      const json = (await res.json()) as {
        data?: { effective?: MaintenanceModeConfig };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "No se pudo actualizar el estado de la web.");
      }
      setMaintenanceEnabled(next.enabled);
      setOnlyWhenLive(next.onlyWhenLive);
      setCloseTimerEnabled(next.closeTimerEnabled);
      setCloseAtTime(next.closeAtTime);
      if (json.data?.effective) {
        setEffectiveClosed(json.data.effective.enabled);
        setEffectiveReason(json.data.effective.reason);
      } else {
        setEffectiveClosed(next.enabled);
        setEffectiveReason(next.enabled ? "MANUAL" : null);
      }
      setFeedback(successMessage);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  // Live Analytics (auto-refresh every 15s while on the "analytics" tab)
  const [liveAnalytics, setLiveAnalytics] = React.useState<AdminLiveAnalyticsDto | null>(null);
  const [loadingLive, setLoadingLive] = React.useState(false);

  const fetchLiveAnalytics = React.useCallback(async () => {
    setLoadingLive(true);
    try {
      const res = await fetch("/api/v1/admin/analytics/live", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: AdminLiveAnalyticsDto };
      if (json.data) setLiveAnalytics(json.data);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  React.useEffect(() => {
    if (section !== "analytics") return;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/v1/admin/analytics/live", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: AdminLiveAnalyticsDto };
        if (json.data && !cancelled) setLiveAnalytics(json.data);
      } catch {
        // Non-critical live poll
      }
    }
    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [section]);

  const totalWeightsBps = Object.values(rarityWeights).reduce((acc, v) => acc + (Number(v) || 0), 0);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <Badge variant="legendary">
            <ShieldAlert className="h-3 w-3" />
            Acceso ADMIN Verificado en Servidor
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
            Centro de Comando — {adminName}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider",
              effectiveClosed
                ? "border-crimson-500/60 bg-crimson-500/15 text-crimson-200"
                : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200",
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                effectiveClosed
                  ? "bg-crimson-400 shadow-[0_0_8px_rgba(255,46,76,0.9)]"
                  : "animate-pulse bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]",
              )}
            />
            {effectiveClosed
              ? effectiveReason === "STREAM_OFFLINE"
                ? "Web Offline (Sin Directo)"
                : effectiveReason === "SCHEDULED_CLOSE"
                  ? `Web Offline (Cierre ${closeAtTime})`
                  : "Web Offline (DOWN)"
              : "Web Online (UP)"}
          </span>
        </div>
      </div>

      {/* Professional Site Availability & Closing Timer Control Panel */}
      <div className="grid gap-4 rounded-2xl border border-white/12 bg-graphite-900/85 p-5 shadow-xl lg:grid-cols-3">
        {/* 1. Manual UP / DOWN Segmented Control */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-obsidian/70 p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                1. Estado de la Web
              </p>
              <Wrench className="h-3.5 w-3.5 text-slate-500" />
            </div>
            <p className="mt-1 text-xs text-slate-300">
              {effectiveClosed
                ? effectiveReason === "STREAM_OFFLINE"
                  ? "Cerrada automáticamente porque @gutaardo16_ está offline en Twitch."
                  : "Los visitantes ven la pantalla de mantenimiento. Tú entras como ADMIN."
                : "La plataforma está abierta y accesible para toda la comunidad."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-graphite-950 p-1">
            <button
              type="button"
              disabled={busy || !effectiveClosed}
              onClick={async () => {
                await saveMaintenanceSettings(
                  {
                    enabled: false,
                    onlyWhenLive: false,
                    closeTimerEnabled,
                    closeAtTime,
                    reopenToday: true,
                  },
                  "Web puesta en ONLINE (UP). Abierta para todos los usuarios.",
                );
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
                !effectiveClosed
                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/60"
                  : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Online
            </button>
            <button
              type="button"
              disabled={busy || effectiveClosed}
              onClick={async () => {
                await saveMaintenanceSettings(
                  {
                    enabled: true,
                    onlyWhenLive,
                    closeTimerEnabled,
                    closeAtTime,
                    reopenToday: false,
                  },
                  "Web puesta en OFFLINE (DOWN). Mantenimiento activo.",
                );
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
                effectiveClosed
                  ? "bg-crimson-500/25 text-crimson-200 ring-1 ring-crimson-400/60"
                  : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              <span className="h-2 w-2 rounded-full bg-crimson-400" />
              Offline
            </button>
          </div>
        </div>

        {/* 2. Scheduled Closing Countdown */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-obsidian/70 p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                2. Horario de Cierre (España)
              </p>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                  closeTimerEnabled
                    ? "bg-amber-500/20 text-amber-200"
                    : "bg-white/10 text-slate-400",
                )}
              >
                {closeTimerEnabled ? "Activo" : "Off"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              {closeTimerEnabled
                ? `Contador fijo visible en toda la web con cierre automático a las ${closeAtTime}.`
                : "Sin cuenta atrás ni cierre por horario."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="time"
              aria-label="Hora de cierre diario"
              value={closeAtTime}
              onChange={(e) => setCloseAtTime(e.target.value || "23:59")}
              className="h-9 rounded-md border border-white/15 bg-graphite-950 px-2.5 font-mono text-xs font-bold text-white focus:border-amber-400/70 focus:outline-none"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                await saveMaintenanceSettings(
                  {
                    enabled: maintenanceEnabled,
                    onlyWhenLive,
                    closeTimerEnabled: true,
                    closeAtTime,
                    reopenToday: false,
                  },
                  `Horario guardado: contador fijo activo con cierre a las ${closeAtTime}.`,
                );
              }}
              className="h-9 flex-1 text-xs"
            >
              Guardar hora
            </Button>
            <Button
              type="button"
              size="sm"
              variant={closeTimerEnabled ? "outline" : "ghost"}
              disabled={busy}
              onClick={async () => {
                const nextTimer = !closeTimerEnabled;
                await saveMaintenanceSettings(
                  {
                    enabled: maintenanceEnabled,
                    onlyWhenLive,
                    closeTimerEnabled: nextTimer,
                    closeAtTime,
                    reopenToday: false,
                  },
                  nextTimer
                    ? `Temporizador ACTIVADO (${closeAtTime}).`
                    : "Temporizador de cierre DESACTIVADO.",
                );
              }}
              className="h-9 px-2.5 text-xs"
            >
              {closeTimerEnabled ? "Quitar" : "Activar"}
            </Button>
          </div>
        </div>

        {/* 3. Optional Twitch Stream Offline Auto-Lock */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-obsidian/70 p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                3. Solo en Directo (Twitch)
              </p>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                  onlyWhenLive
                    ? "bg-purple-500/20 text-purple-200"
                    : "bg-white/10 text-slate-400",
                )}
              >
                {onlyWhenLive ? "Activo" : "Off"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              {onlyWhenLive
                ? "Cierra la web automáticamente cuando @gutaardo16_ está offline en Twitch."
                : "Opcional: desactivado para que tú abras y cierres la web cuando quieras."}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={onlyWhenLive ? "secondary" : "outline"}
            disabled={busy}
            onClick={async () => {
              const nextOnlyWhenLive = !onlyWhenLive;
              await saveMaintenanceSettings(
                {
                  enabled: maintenanceEnabled,
                  onlyWhenLive: nextOnlyWhenLive,
                  closeTimerEnabled,
                  closeAtTime,
                },
                nextOnlyWhenLive
                  ? "Modo Solo en Directo ACTIVADO. Estado actualizado según Twitch."
                  : "Modo Solo en Directo DESACTIVADO (control manual).",
              );
            }}
            className="h-9 w-full text-xs"
          >
            {onlyWhenLive ? "Desactivar cierre por directo" : "Activar cierre automático offline"}
          </Button>
        </div>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {feedback ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <Check className="h-4 w-4 text-emerald-400" />
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tactical Admin Navigation */}
        <aside className="lg:col-span-3">
          <nav className="flex flex-row gap-1.5 overflow-x-auto rounded-xl border border-white/10 bg-graphite-900/80 p-2 lg:flex-col">
            {NAV_SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                    active
                      ? "bg-crimson-500/20 text-crimson-200 ring-1 ring-crimson-500/40"
                      : "text-slate-400 hover:bg-white/5 hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Panel */}
        <div className="flex flex-col gap-6 lg:col-span-9">
          {/* 1. DASHBOARD */}
          {section === "dashboard" ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[
                { label: "Usuarios", value: snapshot.kpis.totalUsers },
                {
                  label: "Cartas Activas / Total",
                  value: `${snapshot.kpis.activeCards} / ${snapshot.kpis.totalCards}`,
                },
                { label: "Packs Abiertos", value: snapshot.kpis.packsOpened },
                {
                  label: "GutoCredits Circulando",
                  value: `${snapshot.kpis.gutocoinsCirculating.toLocaleString("es-ES")} GC`,
                },
                {
                  label: "Intercambios (Pend/Acep)",
                  value: `${snapshot.kpis.pendingTrades} / ${snapshot.kpis.acceptedTrades}`,
                },
                { label: "Eventos Activos", value: snapshot.kpis.activeEvents },
              ].map((kpi) => (
                <TacticalPanel key={kpi.label}>
                  <TacticalPanelContent className="p-5">
                    <p className="font-mono text-2xl font-bold text-white">{kpi.value}</p>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {kpi.label}
                    </p>
                  </TacticalPanelContent>
                </TacticalPanel>
              ))}
            </div>
          ) : null}

          {/* 1b. LIVE ANALYTICS */}
          {section === "analytics" ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-xl font-black uppercase text-white">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
                    Visitantes en Tiempo Real y Analíticas
                  </h2>
                  <p className="text-xs text-slate-400">
                    Se actualiza automáticamente cada 15 segundos. Solo visible para ti como ADMIN.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={loadingLive}
                    onClick={() => void fetchLiveAnalytics()}
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", loadingLive && "animate-spin")} />
                    Actualizar ahora
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a
                      href="https://vercel.com/gtd-org/valorant-cards/analytics"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Vercel Analytics (Países / Gráficas)
                    </a>
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  {
                    label: "Conectados ahora",
                    value: liveAnalytics?.onlineTotal ?? 0,
                    accent: "text-emerald-300",
                  },
                  {
                    label: "Logeados con Twitch",
                    value: liveAnalytics?.onlineTwitchCount ?? 0,
                    accent: "text-purple-300",
                  },
                  {
                    label: "Visitantes sin login",
                    value: liveAnalytics?.onlineAnonymousCount ?? 0,
                    accent: "text-slate-300",
                  },
                  {
                    label: "Visitas acumuladas",
                    value: (liveAnalytics?.totalPageViews ?? 0).toLocaleString("es-ES"),
                    accent: "text-sky-300",
                  },
                ].map((stat) => (
                  <TacticalPanel key={stat.label}>
                    <TacticalPanelContent className="p-4">
                      <p className={cn("font-mono text-2xl font-bold", stat.accent)}>
                        {stat.value}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {stat.label}
                      </p>
                    </TacticalPanelContent>
                  </TacticalPanel>
                ))}
              </div>

              {liveAnalytics && liveAnalytics.topPages.length > 0 ? (
                <TacticalPanel>
                  <TacticalPanelHeader>
                    <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                      Páginas activas ahora mismo
                    </h3>
                  </TacticalPanelHeader>
                  <TacticalPanelContent className="flex flex-wrap gap-2 p-4">
                    {liveAnalytics.topPages.map((p) => (
                      <span
                        key={p.path}
                        className="inline-flex items-center gap-2 rounded-md border border-white/12 bg-obsidian/80 px-3 py-1.5 font-mono text-xs text-slate-200"
                      >
                        <span>{p.path}</span>
                        <Badge variant="crimson">{p.count}</Badge>
                      </span>
                    ))}
                  </TacticalPanelContent>
                </TacticalPanel>
              ) : null}

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h3 className="font-display text-base font-bold uppercase text-white">
                    Quién está mirando la web ahora ({liveAnalytics?.viewers.length ?? 0})
                  </h3>
                </TacticalPanelHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-obsidian/70 uppercase text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Visitante / Usuario Twitch</th>
                        <th className="px-4 py-3">Página actual</th>
                        <th className="px-4 py-3 text-right">Último pulso</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {!liveAnalytics || liveAnalytics.viewers.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                            No hay visitantes activos en los últimos 2 minutos.
                          </td>
                        </tr>
                      ) : (
                        liveAnalytics.viewers.map((v) => (
                          <tr key={`${v.visitorIdShort}-${v.lastSeenAt}`}>
                            <td className="px-4 py-3">
                              {v.username ? (
                                <div className="flex items-center gap-2">
                                  <Badge variant="epic">Twitch</Badge>
                                  <span className="font-semibold text-white">
                                    {v.displayName ?? v.username}
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    @{v.username}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <Badge variant="default">Anónimo</Badge>
                                  <span className="font-mono text-[11px] text-slate-400">
                                    Sesión #{v.visitorIdShort}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-crimson-200">
                              {v.currentPath}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-400">
                              Hace {v.secondsAgo}s
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 2. USERS */}
          {section === "users" ? (
            <div className="flex flex-col gap-5">
              {/* Gift Packs or GutoCredits to Selected Users */}
              <TacticalPanel className="border-amber-400/30 bg-gradient-to-br from-amber-500/[0.06] via-graphite-900 to-graphite-900">
                <TacticalPanelHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase text-white">
                      <Gift className="h-4 w-4 text-amber-300" />
                      Regalar {giftMode === "packs" ? "Packs" : "GutoCredits"} a Usuarios ({selectedGiftUserIds.size} seleccionados)
                    </h2>
                    <div className="flex items-center gap-2">
                      <div className="flex rounded-md border border-white/15 bg-obsidian/80 p-0.5">
                        <button
                          type="button"
                          onClick={() => setGiftMode("packs")}
                          className={`rounded px-2.5 py-1 text-xs font-bold uppercase tracking-wider transition ${giftMode === "packs"
                            ? "bg-amber-400 text-obsidian"
                            : "text-slate-300 hover:text-white"
                            }`}
                        >
                          Packs
                        </button>
                        <button
                          type="button"
                          onClick={() => setGiftMode("credits")}
                          className={`rounded px-2.5 py-1 text-xs font-bold uppercase tracking-wider transition ${giftMode === "credits"
                            ? "bg-amber-400 text-obsidian"
                            : "text-slate-300 hover:text-white"
                            }`}
                        >
                          GutoCredits
                        </button>
                      </div>
                      <Badge variant="legendary">
                        {giftMode === "packs" ? "Aparecen al instante en /packs" : "Saldo instantáneo"}
                      </Badge>
                    </div>
                  </div>
                </TacticalPanelHeader>
                {giftMode === "packs" ? (
                  <TacticalPanelContent className="grid gap-3 p-5 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Tipo de pack
                      </label>
                      <select
                        value={giftPackCode}
                        onChange={(e) => setGiftPackCode(e.target.value)}
                        className="h-10 w-full rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                      >
                        <option value="STANDARD_3">A elegir entre los 3 primeros (Básico · Oro · Diamante)</option>
                        <option value="ELITE_3">A elegir entre los 3 Élite (Ascenso · Inmortal · Radiante)</option>
                        <option value="ANY">A elegir por el usuario (cualquiera)</option>
                        <option value="BASIC_PACK">Pack Táctico Básico (5 cartas)</option>
                        <option value="PREMIUM_PACK">Pack División Platino (5 cartas)</option>
                        <option value="SPECIAL_PACK">Pack Élite Diamante (5 cartas · 1 Rara+)</option>
                        <option value="EVENT_PACK">Pack Ascenso GutaCrew (6 cartas · 1 Rara+)</option>
                        <option value="LEGENDARY_PACK">Pack Sangre Inmortal (4 cartas · 1 Épica+)</option>
                        <option value="RADIANT_PACK">Pack Top 1 Radiante (3 cartas · 50% Leg.)</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Cantidad
                      </label>
                      <Input
                        type="number"
                        min={1}
                        max={50}
                        value={giftPackQty}
                        onChange={(e) => setGiftPackQty(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Motivo / Etiqueta
                      </label>
                      <Input
                        value={giftPackReason}
                        onChange={(e) => setGiftPackReason(e.target.value)}
                        placeholder="Ej: Ganador sorteo directo"
                      />
                    </div>
                    <div className="flex items-end md:col-span-2">
                      <Button
                        type="button"
                        className="w-full"
                        disabled={busy || selectedGiftUserIds.size === 0}
                        onClick={async () => {
                          const qty = Math.max(1, Math.min(50, Number(giftPackQty) || 1));
                          const ok = await runAdminRequest(
                            "/api/v1/admin/packs/grant",
                            {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                userIds: Array.from(selectedGiftUserIds),
                                packCode: giftPackCode,
                                quantity: qty,
                                reason: giftPackReason.trim() || "Regalo de administrador",
                              }),
                            },
                            `Entregados ${qty} pack(s) a ${selectedGiftUserIds.size} usuario(s).`,
                          );
                          if (ok) {
                            setSelectedGiftUserIds(new Set());
                          }
                        }}
                      >
                        <Gift className="h-4 w-4" />
                        Entregar
                      </Button>
                    </div>
                    <p className="text-[11px] text-slate-400 md:col-span-12">
                      Marca uno o varios usuarios en la tabla de abajo (o pulsa &quot;Seleccionar visibles&quot;) y pulsa <strong>Entregar</strong>. Recibirán sus vales gratis inmediatamente en <code>/packs</code> y quedará registrado en Auditoría.
                    </p>
                  </TacticalPanelContent>
                ) : (
                  <TacticalPanelContent className="grid gap-3 p-5 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Cantidad de GutoCredits (GC)
                      </label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={-1000000}
                          max={1000000}
                          value={giftCreditsAmount}
                          onChange={(e) => setGiftCreditsAmount(e.target.value)}
                          placeholder="500"
                        />
                        <div className="flex shrink-0 gap-1">
                          {[100, 500, 1000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setGiftCreditsAmount(String(preset))}
                              className="rounded border border-white/15 bg-obsidian/80 px-2 py-1.5 font-mono text-[11px] font-bold text-amber-300 hover:border-amber-400/60"
                            >
                              +{preset}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="md:col-span-6">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Motivo / Etiqueta
                      </label>
                      <Input
                        value={giftPackReason}
                        onChange={(e) => setGiftPackReason(e.target.value)}
                        placeholder="Ej: Premio sorteo directo"
                      />
                    </div>
                    <div className="flex items-end md:col-span-2">
                      <Button
                        type="button"
                        className="w-full"
                        disabled={
                          busy ||
                          selectedGiftUserIds.size === 0 ||
                          !Number.isInteger(Number(giftCreditsAmount)) ||
                          Number(giftCreditsAmount) === 0
                        }
                        onClick={async () => {
                          const amount = Math.trunc(Number(giftCreditsAmount) || 0);
                          if (amount === 0) return;
                          const reason =
                            giftPackReason.trim().length >= 5
                              ? giftPackReason.trim()
                              : "Regalo de administrador";
                          const selectedUsers = snapshot.users.filter((u) =>
                            selectedGiftUserIds.has(u.id),
                          );
                          let okCount = 0;
                          for (const u of selectedUsers) {
                            const ok = await runAdminRequest(
                              "/api/v1/admin/economy/adjust",
                              {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  targetUsername: u.username,
                                  amount,
                                  reason,
                                }),
                              },
                              `Entregados ${amount > 0 ? `+${amount}` : amount} GC a ${selectedUsers.length} usuario(s).`,
                            );
                            if (ok) okCount += 1;
                          }
                          if (okCount > 0) {
                            setSelectedGiftUserIds(new Set());
                          }
                        }}
                      >
                        <Coins className="h-4 w-4" />
                        Entregar GC
                      </Button>
                    </div>
                    <p className="text-[11px] text-slate-400 md:col-span-12">
                      Marca uno o varios usuarios en la tabla de abajo y pulsa <strong>Entregar GC</strong>. Se acreditará el saldo al instante en su cuenta y quedará registrado en el ledger y Auditoría.
                    </p>
                  </TacticalPanelContent>
                )}
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold uppercase text-white">
                      Gestión de Usuarios ({filteredUsers.length} / {snapshot.users.length})
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Buscar por nombre o Twitch..."
                        className="h-8 w-52 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setSelectedGiftUserIds(new Set(filteredUsers.map((u) => u.id)))
                        }
                      >
                        Seleccionar visibles
                      </Button>
                      {selectedGiftUserIds.size > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelectedGiftUserIds(new Set())}
                        >
                          Limpiar ({selectedGiftUserIds.size})
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </TacticalPanelHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-obsidian/70 uppercase text-slate-400">
                      <tr>
                        <th className="w-10 px-4 py-3">Sel.</th>
                        <th className="px-4 py-3">Usuario</th>
                        <th className="px-4 py-3">Nivel</th>
                        <th className="px-4 py-3">Saldo</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {filteredUsers.map((u) => {
                        const isSelected = selectedGiftUserIds.has(u.id);
                        return (
                          <tr
                            key={u.id}
                            className={isSelected ? "bg-amber-500/[0.06]" : undefined}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Seleccionar a ${u.displayName}`}
                                checked={isSelected}
                                onChange={() =>
                                  setSelectedGiftUserIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(u.id)) {
                                      next.delete(u.id);
                                    } else {
                                      next.add(u.id);
                                    }
                                    return next;
                                  })
                                }
                                className="h-4 w-4 accent-crimson-500 cursor-pointer"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-semibold text-white">{u.displayName}</p>
                                <CommunityRoleBadge badge={u.communityBadge} compact />
                              </div>
                              <p className="font-mono text-[10px] text-slate-400">
                                @{u.username} · {u.twitchId}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300">
                              N{u.level} ({u.uniqueCards} cartas)
                            </td>
                            <td className="px-4 py-3 font-mono text-crimson-200">{u.balance} GC</td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {u.isAdmin ? <Badge variant="legendary">ADMIN</Badge> : null}
                                <Badge variant={u.isBanned ? "crimson" : "uncommon"}>
                                  {u.isBanned ? "Suspendido" : "Activo"}
                                </Badge>
                                <select
                                  aria-label={`Etiqueta Twitch de ${u.username}`}
                                  defaultValue={u.communityBadge ?? "FOLLOWER"}
                                  disabled={busy}
                                  onChange={(e) =>
                                    runAdminRequest(
                                      "/api/v1/admin/users",
                                      {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          userId: u.id,
                                          communityBadge: e.target.value,
                                          reason: `Etiqueta comunitaria de @${u.username} actualizada a ${e.target.value}`,
                                        }),
                                      },
                                      `Etiqueta de @${u.username} actualizada.`,
                                    )
                                  }
                                  className="h-7 rounded border border-white/15 bg-obsidian/90 px-1.5 text-[10px] font-semibold text-slate-200"
                                >
                                  <option value="FOLLOWER">Follower</option>
                                  <option value="SUBSCRIBER">Suscriptor</option>
                                  <option value="VIP">VIP</option>
                                  <option value="MOD">Mod</option>
                                  <option value="BROADCASTER">Streamer</option>
                                </select>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={isSelected ? "primary" : "secondary"}
                                  disabled={busy}
                                  onClick={() =>
                                    setSelectedGiftUserIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(u.id)) next.delete(u.id);
                                      else next.add(u.id);
                                      return next;
                                    })
                                  }
                                >
                                  <Gift className="h-3.5 w-3.5" />
                                  {isSelected ? "Elegido" : "Elegir pack"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={u.isBanned ? "secondary" : "outline"}
                                  disabled={busy}
                                  onClick={() =>
                                    runAdminRequest(
                                      "/api/v1/admin/users",
                                      {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          userId: u.id,
                                          isBanned: !u.isBanned,
                                          reason: u.isBanned
                                            ? "Reactivación administrativa"
                                            : "Suspensión desde panel admin",
                                        }),
                                      },
                                      `Estado de @${u.username} actualizado.`,
                                    )
                                  }
                                >
                                  {u.isBanned ? "Reactivar" : "Suspender"}
                                </Button>

                                {!u.isAdmin ? (
                                  confirmDeleteUserId === u.id ? (
                                    <>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        disabled={busy}
                                        onClick={async () => {
                                          const ok = await runAdminRequest(
                                            `/api/v1/admin/users/${u.id}`,
                                            {
                                              method: "DELETE",
                                              headers: { "Content-Type": "application/json" },
                                              body: JSON.stringify({
                                                reason: `Perfil @${u.username} eliminado por administrador`,
                                              }),
                                            },
                                            `Perfil @${u.username} y todos sus datos eliminados permanentemente.`,
                                          );
                                          if (ok) setConfirmDeleteUserId(null);
                                        }}
                                      >
                                        Confirmar borrado
                                      </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={busy}
                                        onClick={() => setConfirmDeleteUserId(null)}
                                      >
                                        Cancelar
                                      </Button>
                                    </>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="destructive"
                                      disabled={busy}
                                      onClick={() => setConfirmDeleteUserId(u.id)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Eliminar
                                    </Button>
                                  )
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 3. CARDS CRUD + IMAGE UPLOAD */}
          {section === "cards" ? (
            <div className="flex flex-col gap-6">
              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Crear Nueva Carta y Subir Imagen
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await runAdminRequest(
                        "/api/v1/admin/cards",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            code: cardCode,
                            name: cardName,
                            description: cardDesc,
                            categoryId: cardCategoryId,
                            rarityId: cardRarityId,
                            collectionId: cardCollectionId || undefined,
                            frontImageUrl: cardImageUrl,
                          }),
                        },
                        "Carta creada y auditada.",
                      );
                      if (ok) {
                        setCardCode("");
                        setCardName("");
                        setCardDesc("");
                      }
                    }}
                    className="grid gap-4 sm:grid-cols-2"
                  >
                    <Input
                      required
                      placeholder="Código (ej. GC-S01-099)"
                      value={cardCode}
                      onChange={(e) => setCardCode(e.target.value)}
                    />
                    <Input
                      required
                      placeholder="Nombre de la carta"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                    <select
                      value={cardCategoryId}
                      onChange={(e) => setCardCategoryId(e.target.value)}
                      className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                    >
                      {snapshot.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                    <select
                      value={cardRarityId}
                      onChange={(e) => setCardRarityId(e.target.value)}
                      className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                    >
                      {snapshot.rarities.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.code})
                        </option>
                      ))}
                    </select>
                    <select
                      value={cardCollectionId}
                      onChange={(e) => setCardCollectionId(e.target.value)}
                      className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                    >
                      <option value="">Sin asignar a colección</option>
                      {snapshot.collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <Input
                        value={cardImageUrl}
                        onChange={(e) => setCardImageUrl(e.target.value)}
                        placeholder="URL imagen frontal"
                      />
                      <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-graphite-800 px-3 text-xs font-semibold text-white hover:border-crimson-500/60">
                        <Upload className="h-3.5 w-3.5" />
                        Subir
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={handleImageUpload}
                        />
                      </label>
                    </div>
                    <Input
                      className="sm:col-span-2"
                      placeholder="Descripción táctica de la carta"
                      value={cardDesc}
                      onChange={(e) => setCardDesc(e.target.value)}
                    />
                    <div className="sm:col-span-2">
                      <Button type="submit" disabled={busy}>
                        Crear Carta
                      </Button>
                    </div>
                  </form>
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Catálogo Maestro ({snapshot.cards.length})
                  </h2>
                </TacticalPanelHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-obsidian/70 uppercase text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Carta</th>
                        <th className="px-4 py-3">Categoría / Rareza</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {snapshot.cards.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-white">{c.name}</p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {c.code} · {c.season}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-slate-300">
                            {c.categoryName} · {c.rarityName}
                          </td>
                          <td className="px-4 py-2.5">
                            {c.deletedAt ? (
                              <Badge variant="default">Eliminada</Badge>
                            ) : (
                              <Badge variant={c.isActive ? "uncommon" : "crimson"}>
                                {c.isActive ? "Activa" : "Inactiva"}
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {!c.deletedAt ? (
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  disabled={busy}
                                  onClick={() =>
                                    runAdminRequest(
                                      `/api/v1/admin/cards/${c.id}`,
                                      {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ isActive: !c.isActive }),
                                      },
                                      `Carta ${c.code} actualizada.`,
                                    )
                                  }
                                >
                                  {c.isActive ? "Desactivar" : "Activar"}
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="destructive"
                                  aria-label="Eliminar lógicamente"
                                  disabled={busy}
                                  onClick={() =>
                                    runAdminRequest(
                                      `/api/v1/admin/cards/${c.id}`,
                                      { method: "DELETE" },
                                      `Carta ${c.code} eliminada lógicamente.`,
                                    )
                                  }
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 4. CATEGORIES */}
          {section === "categories" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Categorías ({snapshot.categories.length})
                </h2>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runAdminRequest(
                      "/api/v1/admin/categories",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code: catCode, name: catName }),
                      },
                      "Categoría creada.",
                    );
                    if (ok) {
                      setCatCode("");
                      setCatName("");
                    }
                  }}
                  className="flex flex-wrap gap-3"
                >
                  <Input
                    required
                    className="max-w-xs"
                    placeholder="Código (ej. TITLES)"
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value)}
                  />
                  <Input
                    required
                    className="max-w-xs"
                    placeholder="Nombre visible"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Añadir Categoría
                  </Button>
                </form>
                <div className="grid gap-2 sm:grid-cols-3">
                  {snapshot.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-md border border-white/10 bg-obsidian/70 p-3 text-xs"
                    >
                      <p className="font-bold text-white">{cat.name}</p>
                      <p className="font-mono text-slate-400">{cat.code}</p>
                    </div>
                  ))}
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 5. COLLECTIONS */}
          {section === "collections" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Colecciones ({snapshot.collections.length})
                </h2>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runAdminRequest(
                      "/api/v1/admin/collections",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ slug: colSlug, name: colName, season: "S02" }),
                      },
                      "Colección creada.",
                    );
                    if (ok) {
                      setColSlug("");
                      setColName("");
                    }
                  }}
                  className="flex flex-wrap gap-3"
                >
                  <Input
                    required
                    className="max-w-xs"
                    placeholder="slug-coleccion"
                    value={colSlug}
                    onChange={(e) => setColSlug(e.target.value)}
                  />
                  <Input
                    required
                    className="max-w-xs"
                    placeholder="Nombre de colección"
                    value={colName}
                    onChange={(e) => setColName(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Crear Colección
                  </Button>
                </form>
                <div className="grid gap-3 sm:grid-cols-2">
                  {snapshot.collections.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-md border border-white/10 bg-obsidian/70 p-4 text-xs"
                    >
                      <p className="font-bold text-white">{c.name}</p>
                      <p className="mt-1 font-mono text-slate-400">
                        {c.slug} · {c.season} · {c.countsForMainAlbum ? "Álbum Principal" : "Especial"}
                      </p>
                    </div>
                  ))}
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 6. RARITIES & PROBABILITIES */}
          {section === "rarities" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Editor de Rarezas y Probabilidades Globales
                </h2>
                <p className="text-xs text-slate-400">
                  Los pesos se guardan en puntos básicos enteros (10000 bps = 100.00%).
                </p>
              </TacticalPanelHeader>
              <TacticalPanelContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await runAdminRequest(
                      "/api/v1/admin/rarities/weights",
                      {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          reason: rarityReason,
                          weights: snapshot.rarities.map((r) => ({
                            rarityId: r.id,
                            weightBps: Number(rarityWeights[r.id] ?? 0),
                          })),
                        }),
                      },
                      "Probabilidades globales actualizadas atómicamente.",
                    );
                  }}
                  className="flex flex-col gap-4"
                >
                  {snapshot.rarities.map((r) => {
                    const bps = Number(rarityWeights[r.id] ?? 0);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-4 rounded-md border border-white/10 bg-obsidian/70 p-3"
                      >
                        <div>
                          <p className="font-bold text-white">{r.name}</p>
                          <p className="font-mono text-xs text-slate-400">
                            {r.code} ({(bps / 100).toFixed(2)}%)
                          </p>
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={10000}
                          className="w-32 font-mono"
                          value={bps}
                          onChange={(e) =>
                            setRarityWeights((prev) => ({
                              ...prev,
                              [r.id]: Number(e.target.value),
                            }))
                          }
                        />
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between rounded-md border border-white/10 bg-graphite-900 p-3 font-mono text-sm">
                    <span>Suma actual:</span>
                    <span
                      className={
                        totalWeightsBps === 10000 ? "font-bold text-emerald-400" : "font-bold text-crimson-400"
                      }
                    >
                      {totalWeightsBps} / 10000 bps ({(totalWeightsBps / 100).toFixed(2)}%)
                    </span>
                  </div>

                  <Input
                    required
                    minLength={5}
                    placeholder="Motivo del ajuste de probabilidades (obligatorio para auditoría)"
                    value={rarityReason}
                    onChange={(e) => setRarityReason(e.target.value)}
                  />
                  <Button type="submit" disabled={busy || totalWeightsBps !== 10000}>
                    Guardar Probabilidades
                  </Button>
                </form>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 7. PACKS */}
          {section === "packs" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Gestión de Packs ({snapshot.packs.length})
                </h2>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runAdminRequest(
                      "/api/v1/admin/packs",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: packCode,
                          name: packName,
                          packType,
                          cardsCount: Number(packCardsCount),
                          costGutocoins: Number(packCost),
                          collectionId: snapshot.collections[0]?.id,
                        }),
                      },
                      "Sobre creado y vinculado al pool.",
                    );
                    if (ok) {
                      setPackCode("");
                      setPackName("");
                    }
                  }}
                  className="grid gap-3 sm:grid-cols-3"
                >
                  <Input
                    required
                    placeholder="Código (ej. S02_PACK)"
                    value={packCode}
                    onChange={(e) => setPackCode(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Nombre del pack"
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                  />
                  <select
                    value={packType}
                    onChange={(e) => setPackType(e.target.value)}
                    className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                  >
                    <option value="BASIC_PACK">BASIC_PACK</option>
                    <option value="PREMIUM_PACK">PREMIUM_PACK</option>
                    <option value="SPECIAL_PACK">SPECIAL_PACK</option>
                    <option value="LEGENDARY_PACK">LEGENDARY_PACK</option>
                    <option value="EVENT_PACK">EVENT_PACK</option>
                  </select>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    placeholder="Cartas"
                    value={packCardsCount}
                    onChange={(e) => setPackCardsCount(e.target.value)}
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Coste GC"
                    value={packCost}
                    onChange={(e) => setPackCost(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Crear Sobre
                  </Button>
                </form>

                <div className="grid gap-3 sm:grid-cols-2">
                  {snapshot.packs.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-md border border-white/10 bg-obsidian/70 p-4 text-xs"
                    >
                      <p className="font-bold text-white">{p.name}</p>
                      <p className="mt-1 font-mono text-slate-400">
                        {p.code} · {p.cardsCount} cartas · {p.costGutocoins} GC
                      </p>
                    </div>
                  ))}
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 8. ECONOMY & REWARD GRANTS */}
          {section === "economy" ? (
            <div className="grid gap-6 md:grid-cols-2">
              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Ajuste de GutoCredits
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await runAdminRequest(
                        "/api/v1/admin/economy/adjust",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            targetUsername: econUser,
                            amount: Number(econAmount),
                            reason: econReason,
                          }),
                        },
                        "Ajuste de GutoCredits registrado en ledger y audit_logs.",
                      );
                      if (ok) {
                        setEconUser("");
                        setEconReason("");
                      }
                    }}
                    className="flex flex-col gap-3"
                  >
                    <Input
                      required
                      placeholder="Username Twitch destino"
                      value={econUser}
                      onChange={(e) => setEconUser(e.target.value)}
                    />
                    <Input
                      required
                      type="number"
                      placeholder="Cantidad (+ crédito / - débito)"
                      value={econAmount}
                      onChange={(e) => setEconAmount(e.target.value)}
                    />
                    <Input
                      required
                      minLength={5}
                      placeholder="Motivo obligatorio"
                      value={econReason}
                      onChange={(e) => setEconReason(e.target.value)}
                    />
                    <Button type="submit" disabled={busy}>
                      Aplicar Movimiento Contable
                    </Button>
                  </form>
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Entregar Carta a Usuario
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await runAdminRequest(
                        "/api/v1/admin/rewards/grant",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            targetUsername: grantUser,
                            cardId: grantCardId,
                            quantity: Number(grantQty),
                            reason: grantReason,
                          }),
                        },
                        "Carta entregada y registrada en inventario y auditoría.",
                      );
                      if (ok) {
                        setGrantUser("");
                        setGrantReason("");
                      }
                    }}
                    className="flex flex-col gap-3"
                  >
                    <Input
                      required
                      placeholder="Username Twitch destino"
                      value={grantUser}
                      onChange={(e) => setGrantUser(e.target.value)}
                    />
                    <select
                      value={grantCardId}
                      onChange={(e) => setGrantCardId(e.target.value)}
                      className="h-10 rounded-md border border-white/15 bg-obsidian/80 px-3 text-sm text-white"
                    >
                      {snapshot.cards
                        .filter((c) => !c.deletedAt)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name} ({c.rarityName})
                          </option>
                        ))}
                    </select>
                    <Input
                      required
                      type="number"
                      min={1}
                      max={50}
                      value={grantQty}
                      onChange={(e) => setGrantQty(e.target.value)}
                    />
                    <Input
                      required
                      minLength={5}
                      placeholder="Motivo de la entrega"
                      value={grantReason}
                      onChange={(e) => setGrantReason(e.target.value)}
                    />
                    <Button type="submit" disabled={busy}>
                      Entregar Recompensa
                    </Button>
                  </form>
                </TacticalPanelContent>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 9. TRANSACTIONS */}
          {section === "transactions" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Últimas Transacciones Económicas ({snapshot.transactions.length})
                </h2>
              </TacticalPanelHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-obsidian/70 uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Usuario</th>
                      <th className="px-4 py-3">Tipo</th>
                      <th className="px-4 py-3">Motivo</th>
                      <th className="px-4 py-3 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {snapshot.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-4 py-2.5 font-mono text-white">@{tx.username}</td>
                        <td className="px-4 py-2.5 text-slate-300">{tx.txType}</td>
                        <td className="px-4 py-2.5 text-slate-400">{tx.reason}</td>
                        <td
                          className={cn(
                            "px-4 py-2.5 text-right font-mono font-bold",
                            tx.amount > 0 ? "text-emerald-400" : "text-crimson-400",
                          )}
                        >
                          {tx.amount > 0 ? `+${tx.amount}` : tx.amount} GC
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TacticalPanel>
          ) : null}

          {/* 10. TRADES */}
          {section === "trades" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Monitor de Intercambios ({snapshot.trades.length})
                </h2>
              </TacticalPanelHeader>
              <div className="divide-y divide-white/8 p-4 text-xs">
                {snapshot.trades.map((tr) => (
                  <div key={tr.id} className="flex items-center justify-between py-2.5">
                    <span className="font-mono text-slate-300">{tr.id}</span>
                    <Badge variant="default">{tr.status}</Badge>
                    <span className="font-mono text-slate-500">
                      {new Date(tr.createdAt).toLocaleString("es-ES")}
                    </span>
                  </div>
                ))}
              </div>
            </TacticalPanel>
          ) : null}

          {/* 11. EVENTS */}
          {section === "events" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Eventos Temporales ({snapshot.events.length})
                </h2>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const now = new Date();
                    const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
                    const ok = await runAdminRequest(
                      "/api/v1/admin/events",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          slug: evSlug,
                          name: evName,
                          startsAt: now.toISOString(),
                          endsAt: end.toISOString(),
                          rewardGutocoins: Number(evRewardGc),
                        }),
                      },
                      "Evento temporal creado.",
                    );
                    if (ok) {
                      setEvSlug("");
                      setEvName("");
                    }
                  }}
                  className="grid gap-3 sm:grid-cols-4"
                >
                  <Input
                    required
                    placeholder="slug-evento"
                    value={evSlug}
                    onChange={(e) => setEvSlug(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Nombre del evento"
                    value={evName}
                    onChange={(e) => setEvName(e.target.value)}
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Premio GC"
                    value={evRewardGc}
                    onChange={(e) => setEvRewardGc(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Crear Evento (14d)
                  </Button>
                </form>
                <div className="grid gap-3">
                  {snapshot.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between rounded-md border border-white/10 bg-obsidian/70 p-3 text-xs"
                    >
                      <span className="font-bold text-white">{ev.name}</span>
                      <span className="font-mono text-slate-400">
                        {new Date(ev.startsAt).toLocaleDateString("es-ES")} →{" "}
                        {new Date(ev.endsAt).toLocaleDateString("es-ES")}
                      </span>
                    </div>
                  ))}
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 12. ACHIEVEMENTS */}
          {section === "achievements" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Logros Configurables ({snapshot.achievements.length})
                </h2>
              </TacticalPanelHeader>
              <TacticalPanelContent className="flex flex-col gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await runAdminRequest(
                      "/api/v1/admin/achievements",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: achCode,
                          name: achName,
                          ruleType: "UNIQUE_CARDS_COUNT",
                          threshold: Number(achThreshold),
                          rewardGutocoins: 250,
                          rewardXp: 150,
                        }),
                      },
                      "Logro creado.",
                    );
                    if (ok) {
                      setAchCode("");
                      setAchName("");
                    }
                  }}
                  className="grid gap-3 sm:grid-cols-4"
                >
                  <Input
                    required
                    placeholder="CODE_LOGRO"
                    value={achCode}
                    onChange={(e) => setAchCode(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Nombre del logro"
                    value={achName}
                    onChange={(e) => setAchName(e.target.value)}
                  />
                  <Input
                    type="number"
                    min={1}
                    placeholder="Umbral cartas"
                    value={achThreshold}
                    onChange={(e) => setAchThreshold(e.target.value)}
                  />
                  <Button type="submit" disabled={busy}>
                    Crear Logro
                  </Button>
                </form>
                <div className="grid gap-2 sm:grid-cols-2">
                  {snapshot.achievements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-md border border-white/10 bg-obsidian/70 p-3 text-xs"
                    >
                      <p className="font-bold text-white">{a.name}</p>
                      <p className="font-mono text-slate-400">
                        {a.code} · {a.ruleType} · +{a.rewardGutocoins} GC
                      </p>
                    </div>
                  ))}
                </div>
              </TacticalPanelContent>
            </TacticalPanel>
          ) : null}

          {/* 12B. TWITCH EVENTSUB */}
          {section === "twitch" ? (
            <div className="flex flex-col gap-6">
              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Reglas Twitch EventSub ({snapshot.twitch.rules.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Endpoint webhook: <code className="text-crimson-300">/api/v1/webhooks/twitch/eventsub</code>.
                    Las recompensas reales permanecen en modo DRY_RUN hasta activar las credenciales y el flag maestro.
                  </p>
                </TacticalPanelHeader>
                <TacticalPanelContent className="flex flex-col gap-3">
                  {snapshot.twitch.rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/10 bg-obsidian/70 p-3.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{rule.name}</p>
                        <p className="mt-0.5 font-mono text-slate-400">
                          {rule.eventType} → {rule.rewardType} ({JSON.stringify(rule.rewardConfig)}) ·
                          cooldown {rule.cooldownSeconds}s
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={rule.isEnabled ? "secondary" : "outline"}
                        disabled={busy}
                        onClick={() =>
                          runAdminRequest(
                            "/api/v1/admin/twitch/rules",
                            {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                ruleId: rule.id,
                                isEnabled: !rule.isEnabled,
                              }),
                            },
                            `Regla "${rule.name}" ${rule.isEnabled ? "desactivada" : "activada"}.`,
                          )
                        }
                      >
                        {rule.isEnabled ? "Activa (Desactivar)" : "Inactiva (Activar)"}
                      </Button>
                    </div>
                  ))}
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Notificaciones EventSub Recibidas ({snapshot.twitch.events.length})
                  </h2>
                </TacticalPanelHeader>
                <div className="divide-y divide-white/8 p-4 text-xs">
                  {snapshot.twitch.events.length === 0 ? (
                    <p className="text-slate-400">
                      Aún no se han recibido notificaciones firmadas de Twitch EventSub.
                    </p>
                  ) : (
                    snapshot.twitch.events.map((ev) => (
                      <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span className="font-mono text-white">{ev.eventType}</span>
                        <span className="font-mono text-slate-400">{ev.twitchMessageId.slice(0, 18)}</span>
                        <Badge variant={ev.status === "PROCESSED" ? "uncommon" : "default"}>
                          {ev.status}
                        </Badge>
                        <span className="font-mono text-slate-500">
                          {new Date(ev.createdAt).toLocaleString("es-ES")}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 13. SETTINGS */}
          {section === "settings" ? (
            <div className="flex flex-col gap-6">
              <TacticalPanel className="border-purple-500/35">
                <TacticalPanelHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-lg font-bold uppercase text-white">
                      Overlays para OBS y Stream (Sobres · Épicas y Legendarias)
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider ${obsOverlaysConfig.enabled
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-crimson-400/60 bg-crimson-500/20 text-crimson-200"
                        }`}
                    >
                      {obsOverlaysConfig.enabled ? "ACTIVOS" : "DESACTIVADOS"}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={obsOverlaysConfig.enabled ? "outline" : "primary"}
                    disabled={busy}
                    onClick={() =>
                      updateObsOverlaysConfig(
                        { enabled: !obsOverlaysConfig.enabled },
                        obsOverlaysConfig.enabled
                          ? "Desactivación global de overlays OBS"
                          : "Activación global de overlays OBS",
                        obsOverlaysConfig.enabled
                          ? "Overlays OBS desactivados. No saltarán alertas en directo."
                          : "Overlays OBS activados de nuevo.",
                      )
                    }
                  >
                    {obsOverlaysConfig.enabled ? "Desactivar Overlays" : "Activar Overlays"}
                  </Button>
                </TacticalPanelHeader>
                <TacticalPanelContent className="flex flex-col gap-4">
                  <p className="text-xs leading-relaxed text-slate-300">
                    Añade cada URL como una fuente <strong>Navegador (Browser Source)</strong> en
                    OBS Studio (fondo transparente automático) para que se vea tanto en tu vista de{" "}
                    <strong>OBS</strong> como en el <strong>directo de Twitch</strong>.{" "}
                    <strong className="text-amber-300">Para escucharlo TÚ y el stream:</strong>{" "}
                    marca <em>«Controlar audio mediante OBS»</em> en la fuente y en{" "}
                    <em>Propiedades de audio avanzadas</em> selecciona{" "}
                    <strong>«Monitorización y salida»</strong>. Puedes ajustar el volumen añadiendo{" "}
                    <code className="text-slate-200">&amp;vol=0.8</code> o silenciar con{" "}
                    <code className="text-slate-200">&amp;mute=1</code>.
                  </p>

                  {/* Overlay 1: Pack Openings */}
                  <div className="flex flex-col gap-2 rounded-lg border border-crimson-500/30 bg-graphite-950/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-crimson-300">
                          1. Overlay de Apertura de Sobres
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${obsOverlaysConfig.enabled && obsOverlaysConfig.packsEnabled
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                            : "border-slate-500/50 bg-slate-500/15 text-slate-300"
                            }`}
                        >
                          {obsOverlaysConfig.enabled && obsOverlaysConfig.packsEnabled
                            ? "Activo"
                            : "Desactivado"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">
                          OBS recomendado: 1120×440
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={obsOverlaysConfig.packsEnabled ? "outline" : "primary"}
                          disabled={busy || !obsOverlaysConfig.enabled}
                          onClick={() =>
                            updateObsOverlaysConfig(
                              { packsEnabled: !obsOverlaysConfig.packsEnabled },
                              obsOverlaysConfig.packsEnabled
                                ? "Desactivación de overlay de apertura de sobres"
                                : "Activación de overlay de apertura de sobres",
                              obsOverlaysConfig.packsEnabled
                                ? "Overlay de Apertura de Sobres desactivado."
                                : "Overlay de Apertura de Sobres activado.",
                            )
                          }
                        >
                          {obsOverlaysConfig.packsEnabled ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Muestra en directo cada sobre abierto (desde la web o con{" "}
                      <code className="text-crimson-300">!pack</code>) con animación del sobre y sus
                      cartas.
                    </p>
                    <div className="flex flex-col gap-2.5">
                      {/* 1A: 3-card packs */}
                      <div className="flex flex-col gap-1.5 rounded-md border border-white/10 bg-obsidian/50 p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-200">
                            Sobres de 3 cartas (3 seguidas · Radiante)
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            OBS recomendado: 740×430
                          </span>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            readOnly
                            value={
                              obsPacksOverlayUrl
                                ? `${obsPacksOverlayUrl}&size=3`
                                : "Sin token configurado — pulsa Generar / Rotar Token"
                            }
                            className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-1.5 font-mono text-xs text-slate-200"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              busy || !obsOverlaysConfig.enabled || !obsOverlaysConfig.packsEnabled
                            }
                            onClick={() => triggerObsTestEvent("pack_opening", 3)}
                          >
                            Probar 3 cartas
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={!obsPacksOverlayUrl}
                            onClick={async () => {
                              if (!obsPacksOverlayUrl) return;
                              await navigator.clipboard.writeText(`${obsPacksOverlayUrl}&size=3`);
                              setCopiedObsKey("packs-3");
                              window.setTimeout(() => setCopiedObsKey(null), 2000);
                            }}
                          >
                            {copiedObsKey === "packs-3" ? "¡Copiada!" : "Copiar URL (3)"}
                          </Button>
                        </div>
                      </div>

                      {/* 1B: 4-card packs */}
                      <div className="flex flex-col gap-1.5 rounded-md border border-white/10 bg-obsidian/50 p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-crimson-200">
                            Sobres de 4 cartas (2 arriba + 2 abajo · Inmortal)
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            OBS recomendado: 540×580
                          </span>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            readOnly
                            value={
                              obsPacksOverlayUrl
                                ? `${obsPacksOverlayUrl}&size=4`
                                : "Sin token configurado — pulsa Generar / Rotar Token"
                            }
                            className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-1.5 font-mono text-xs text-slate-200"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              busy || !obsOverlaysConfig.enabled || !obsOverlaysConfig.packsEnabled
                            }
                            onClick={() => triggerObsTestEvent("pack_opening", 4)}
                          >
                            Probar 4 cartas
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={!obsPacksOverlayUrl}
                            onClick={async () => {
                              if (!obsPacksOverlayUrl) return;
                              await navigator.clipboard.writeText(`${obsPacksOverlayUrl}&size=4`);
                              setCopiedObsKey("packs-4");
                              window.setTimeout(() => setCopiedObsKey(null), 2000);
                            }}
                          >
                            {copiedObsKey === "packs-4" ? "¡Copiada!" : "Copiar URL (4)"}
                          </Button>
                        </div>
                      </div>

                      {/* 1C: 5 & 6-card packs */}
                      <div className="flex flex-col gap-1.5 rounded-md border border-white/10 bg-obsidian/50 p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                            Sobres de 5 y 6 cartas (3+2 / 3+3 · Básico, Platino, Diamante y Ascenso)
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            OBS recomendado: 720×580
                          </span>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            readOnly
                            value={
                              obsPacksOverlayUrl
                                ? `${obsPacksOverlayUrl}&size=5-6`
                                : "Sin token configurado — pulsa Generar / Rotar Token"
                            }
                            className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-1.5 font-mono text-xs text-slate-200"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              busy || !obsOverlaysConfig.enabled || !obsOverlaysConfig.packsEnabled
                            }
                            onClick={() => triggerObsTestEvent("pack_opening", 5)}
                          >
                            Probar 5
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              busy || !obsOverlaysConfig.enabled || !obsOverlaysConfig.packsEnabled
                            }
                            onClick={() => triggerObsTestEvent("pack_opening", 6)}
                          >
                            Probar 6
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={!obsPacksOverlayUrl}
                            onClick={async () => {
                              if (!obsPacksOverlayUrl) return;
                              await navigator.clipboard.writeText(`${obsPacksOverlayUrl}&size=5-6`);
                              setCopiedObsKey("packs-5-6");
                              window.setTimeout(() => setCopiedObsKey(null), 2000);
                            }}
                          >
                            {copiedObsKey === "packs-5-6" ? "¡Copiada!" : "Copiar URL (5-6)"}
                          </Button>
                          {obsPacksOverlayUrl ? (
                            <Button asChild size="sm" variant="secondary">
                              <a
                                href={`${obsPacksOverlayUrl}&size=5-6&test=godpack`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                God Pack
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Overlay 2: Epic & Legendary Pulls */}
                  <div className="flex flex-col gap-2 rounded-lg border border-purple-400/35 bg-graphite-950/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-purple-300">
                          2. Overlay de Cartas Épicas y Legendarias
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${obsOverlaysConfig.enabled && obsOverlaysConfig.pullsEnabled
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                            : "border-slate-500/50 bg-slate-500/15 text-slate-300"
                            }`}
                        >
                          {obsOverlaysConfig.enabled && obsOverlaysConfig.pullsEnabled
                            ? "Activo"
                            : "Desactivado"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">
                          OBS recomendado: 820×620
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={obsOverlaysConfig.pullsEnabled ? "outline" : "primary"}
                          disabled={busy || !obsOverlaysConfig.enabled}
                          onClick={() =>
                            updateObsOverlaysConfig(
                              { pullsEnabled: !obsOverlaysConfig.pullsEnabled },
                              obsOverlaysConfig.pullsEnabled
                                ? "Desactivación de overlay de cartas épicas/legendarias"
                                : "Activación de overlay de cartas épicas/legendarias",
                              obsOverlaysConfig.pullsEnabled
                                ? "Overlay de Épicas y Legendarias desactivado."
                                : "Overlay de Épicas y Legendarias activado.",
                            )
                          }
                        >
                          {obsOverlaysConfig.pullsEnabled ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Alerta exclusiva con sonido y efectos cuando sale una carta{" "}
                      <strong className="text-purple-300">Épica</strong> o{" "}
                      <strong className="text-amber-300">Legendaria</strong>.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        readOnly
                        value={
                          obsPullsOverlayUrl ||
                          "Sin token configurado — pulsa Generar / Rotar Token"
                        }
                        className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-2 font-mono text-xs text-slate-200"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || !obsOverlaysConfig.enabled || !obsOverlaysConfig.pullsEnabled}
                        onClick={() => triggerObsTestEvent("card_pull")}
                      >
                        Probar en OBS
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={!obsPullsOverlayUrl}
                        onClick={async () => {
                          if (!obsPullsOverlayUrl) return;
                          await navigator.clipboard.writeText(obsPullsOverlayUrl);
                          setCopiedObsKey("pulls");
                          window.setTimeout(() => setCopiedObsKey(null), 2000);
                        }}
                      >
                        {copiedObsKey === "pulls" ? "¡Copiada!" : "Copiar URL Alertas"}
                      </Button>
                      {obsPullsOverlayUrl ? (
                        <>
                          <Button asChild size="sm" variant="secondary">
                            <a
                              href={`${obsPullsOverlayUrl}&test=epic`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Probar Épica
                            </a>
                          </Button>
                          <Button asChild size="sm" variant="secondary">
                            <a
                              href={`${obsPullsOverlayUrl}&test=legendary`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Probar Legendaria
                            </a>
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Overlay 3: Community Goal Bar */}
                  <div className="flex flex-col gap-2 rounded-lg border border-amber-400/35 bg-graphite-950/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold uppercase tracking-wide text-amber-300">
                          3. Barra de Meta Comunitaria
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${obsOverlaysConfig.enabled && obsOverlaysConfig.goalEnabled
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                            : "border-slate-500/50 bg-slate-500/15 text-slate-300"
                            }`}
                        >
                          {obsOverlaysConfig.enabled && obsOverlaysConfig.goalEnabled
                            ? "Activo"
                            : "Desactivado"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">
                          OBS recomendado: 640×140
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant={obsOverlaysConfig.goalEnabled ? "outline" : "primary"}
                          disabled={busy || !obsOverlaysConfig.enabled}
                          onClick={() =>
                            updateObsOverlaysConfig(
                              { goalEnabled: !obsOverlaysConfig.goalEnabled },
                              obsOverlaysConfig.goalEnabled
                                ? "Desactivación de barra de meta comunitaria OBS"
                                : "Activación de barra de meta comunitaria OBS",
                              obsOverlaysConfig.goalEnabled
                                ? "Barra de Meta Comunitaria desactivada."
                                : "Barra de Meta Comunitaria activada.",
                            )
                          }
                        >
                          {obsOverlaysConfig.goalEnabled ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Cuenta en directo los packs abiertos por la comunidad. Cambia la meta, el
                      premio o reinicia el contador aquí sin tocar OBS.
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[110px_1fr_auto_auto]">
                      <input
                        type="number"
                        min={5}
                        max={1000}
                        value={goalTargetInput}
                        onChange={(e) => setGoalTargetInput(e.target.value)}
                        aria-label="Meta de packs"
                        className="rounded-md border border-white/15 bg-obsidian px-3 py-1.5 font-mono text-xs text-slate-100"
                        placeholder="50"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        value={goalRewardInput}
                        onChange={(e) => setGoalRewardInput(e.target.value)}
                        aria-label="Premio de la meta"
                        className="rounded-md border border-white/15 bg-obsidian px-3 py-1.5 text-xs text-slate-100"
                        placeholder="2 PACKS IMMORTAL + 1 RADIANTE"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          const parsed = Number.parseInt(goalTargetInput, 10);
                          const nextTarget = Number.isFinite(parsed)
                            ? Math.max(5, Math.min(1000, parsed))
                            : 50;
                          const nextReward =
                            goalRewardInput.trim() || "2 PACKS IMMORTAL + 1 RADIANTE";
                          updateObsOverlaysConfig(
                            { goalTarget: nextTarget, goalReward: nextReward },
                            "Actualización de meta y premio de barra OBS",
                            `Meta actualizada: ${nextTarget} packs (${nextReward}).`,
                          );
                        }}
                      >
                        Guardar meta
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          updateObsOverlaysConfig(
                            { goalResetAt: new Date().toISOString() },
                            "Reinicio manual del contador de barra de meta OBS",
                            "Contador de la barra de meta reiniciado a 0.",
                          )
                        }
                      >
                        Reiniciar a 0
                      </Button>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        readOnly
                        value={obsGoalOverlayUrl || "Sin token configurado"}
                        className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-2 font-mono text-xs text-slate-200"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={!obsGoalOverlayUrl}
                        onClick={async () => {
                          if (!obsGoalOverlayUrl) return;
                          await navigator.clipboard.writeText(obsGoalOverlayUrl);
                          setCopiedObsKey("goal");
                          window.setTimeout(() => setCopiedObsKey(null), 2000);
                        }}
                      >
                        {copiedObsKey === "goal" ? "¡Copiada!" : "Copiar URL Barra"}
                      </Button>
                      {obsGoalOverlayUrl ? (
                        <Button asChild size="sm" variant="secondary">
                          <a href={obsGoalOverlayUrl} target="_blank" rel="noopener noreferrer">
                            Abrir Barra
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Legacy combined URL + Rotate Token */}
                  <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-obsidian/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                        Overlay Combinado (Épicas, Legendarias y Recompensas Subs/Bits)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          const bytes = new Uint8Array(24);
                          crypto.getRandomValues(bytes);
                          const nextToken = Array.from(bytes, (b) =>
                            b.toString(16).padStart(2, "0"),
                          ).join("");
                          void runAdminRequest(
                            "/api/v1/admin/settings",
                            {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                key: "obs_overlay_token",
                                value: nextToken,
                                description:
                                  "Token secreto para autenticar el Browser Source del Overlay de OBS.",
                                reason: "Rotación de token secreto del Overlay OBS",
                              }),
                            },
                            "Token del Overlay OBS regenerado. Actualiza tus URLs en OBS Studio.",
                          );
                        }}
                      >
                        Rotar Token
                      </Button>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        readOnly
                        value={obsOverlayUrl || "Sin token configurado — pulsa Rotar Token"}
                        className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-2 font-mono text-xs text-slate-300"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || !obsOverlaysConfig.enabled}
                        onClick={() => triggerObsTestEvent("twitch_reward")}
                      >
                        Probar Sub/Bits
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={!obsOverlayUrl}
                        onClick={async () => {
                          if (!obsOverlayUrl) return;
                          await navigator.clipboard.writeText(obsOverlayUrl);
                          setCopiedObsKey("all");
                          window.setTimeout(() => setCopiedObsKey(null), 2000);
                        }}
                      >
                        {copiedObsKey === "all" ? "¡Copiada!" : "Copiar URL"}
                      </Button>
                    </div>
                  </div>
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel className="border-indigo-500/35">
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Integración con Discord (Webhook de Legendarias)
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent>
                  <form
                    className="flex flex-col gap-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = discordWebhookUrl.trim();
                      if (
                        clean &&
                        !clean.startsWith("https://discord.com/api/webhooks/") &&
                        !clean.startsWith("https://discordapp.com/api/webhooks/")
                      ) {
                        setError(
                          "La URL del Webhook debe empezar por https://discord.com/api/webhooks/",
                        );
                        return;
                      }
                      await runAdminRequest(
                        "/api/v1/admin/settings",
                        {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            key: "discord_webhook_url",
                            value: clean,
                            description:
                              "URL de Webhook de Discord para anunciar cartas Legendarias en el servidor de la comunidad.",
                            reason: "Configuración de Webhook de Discord desde /admin",
                          }),
                        },
                        clean
                          ? "Webhook de Discord guardado. Cada carta Legendaria se anunciará en tu servidor."
                          : "Webhook de Discord desactivado.",
                      );
                    }}
                  >
                    <p className="text-xs leading-relaxed text-slate-300">
                      Crea un Webhook en tu canal de Discord (<strong>Editar Canal → Integraciones → Webhooks → Nuevo Webhook → Copiar URL</strong>) y pégalo aquí. Cada vez que alguien saque una carta <strong>Legendaria</strong>, se publicará automáticamente un embed con su avatar de Twitch y la carta.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="url"
                        value={discordWebhookUrl}
                        onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                        placeholder="https://discord.com/api/webhooks/..."
                        className="flex-1 rounded-md border border-white/15 bg-obsidian px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-500"
                      />
                      <Button type="submit" size="sm" disabled={busy}>
                        Guardar Webhook
                      </Button>
                    </div>
                  </form>
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Apoyo al Hosting (PayPal) y Redes Sociales
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent>
                  <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const cleanPaypal = sanitizeHttpsUrl(paypalUrl);
                      if (paypalUrl.trim() && !cleanPaypal) {
                        setError("El enlace de PayPal debe empezar por https:// (ej. https://paypal.me/tuusuario).");
                        return;
                      }
                      await runAdminRequest(
                        "/api/v1/admin/settings",
                        {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            key: CREATOR_LINKS_SETTING_KEY,
                            value: {
                              paypalEnabled,
                              paypalUrl: cleanPaypal,
                              paypalMessage: paypalMessage.trim(),
                              twitchUrl: sanitizeHttpsUrl(twitchUrl),
                              instagramUrl: sanitizeHttpsUrl(instagramUrl),
                              tiktokUrl: sanitizeHttpsUrl(tiktokUrl),
                              twitterUrl: sanitizeHttpsUrl(twitterUrl),
                            },
                            description:
                              "Enlaces de PayPal (apoyo voluntario al hosting) y redes sociales del creador",
                            reason: "Actualización de PayPal y redes sociales desde /admin",
                          }),
                        },
                        "Enlaces de PayPal y redes sociales actualizados en toda la web.",
                      );
                    }}
                  >
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-200 sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={paypalEnabled}
                        onChange={(e) => setPaypalEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-white/20 bg-obsidian accent-crimson-500"
                      />
                      Mostrar bloque de apoyo voluntario al hosting (PayPal)
                    </label>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Enlace de PayPal (https://paypal.me/... o enlace de donación)
                      </label>
                      <input
                        type="url"
                        value={paypalUrl}
                        onChange={(e) => setPaypalUrl(e.target.value)}
                        placeholder="https://paypal.me/gutaardo16"
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Texto del bloque de apoyo al hosting
                      </label>
                      <input
                        type="text"
                        value={paypalMessage}
                        onChange={(e) => setPaypalMessage(e.target.value)}
                        maxLength={240}
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Twitch URL
                      </label>
                      <input
                        type="url"
                        value={twitchUrl}
                        onChange={(e) => setTwitchUrl(e.target.value)}
                        placeholder="https://www.twitch.tv/gutaardo16_"
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Instagram URL
                      </label>
                      <input
                        type="url"
                        value={instagramUrl}
                        onChange={(e) => setInstagramUrl(e.target.value)}
                        placeholder="https://www.instagram.com/gutaardo16_"
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        TikTok URL
                      </label>
                      <input
                        type="url"
                        value={tiktokUrl}
                        onChange={(e) => setTiktokUrl(e.target.value)}
                        placeholder="https://www.tiktok.com/@gutaardo16_"
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        X / Twitter URL
                      </label>
                      <input
                        type="url"
                        value={twitterUrl}
                        onChange={(e) => setTwitterUrl(e.target.value)}
                        placeholder="https://x.com/gutaardo16_"
                        className="w-full rounded-md border border-white/15 bg-obsidian px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Button type="submit" disabled={busy}>
                        Guardar PayPal y Redes Sociales
                      </Button>
                    </div>
                  </form>
                </TacticalPanelContent>
              </TacticalPanel>

              <TacticalPanel>
                <TacticalPanelHeader>
                  <h2 className="font-display text-lg font-bold uppercase text-white">
                    Configuración Global del Sistema
                  </h2>
                </TacticalPanelHeader>
                <TacticalPanelContent className="flex flex-col gap-3">
                  {snapshot.settings.map((s) => (
                    <div
                      key={s.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/10 bg-obsidian/70 p-3.5 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-white">{s.key}</p>
                        <p className="mt-0.5 text-slate-400">{s.description}</p>
                      </div>
                      <Badge variant="default">{JSON.stringify(s.value)}</Badge>
                    </div>
                  ))}
                </TacticalPanelContent>
              </TacticalPanel>
            </div>
          ) : null}

          {/* 14. AUDIT LOGS */}
          {section === "audit" ? (
            <TacticalPanel>
              <TacticalPanelHeader>
                <h2 className="font-display text-lg font-bold uppercase text-white">
                  Registro de Auditoría Inmutable ({snapshot.auditLogs.length})
                </h2>
              </TacticalPanelHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-obsidian/70 uppercase text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Acción</th>
                      <th className="px-4 py-3">Entidad / Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {snapshot.auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-400">
                          {new Date(log.createdAt).toLocaleString("es-ES")}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-white">@{log.actorUsername}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant="crimson">{log.action}</Badge>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">
                          {log.entityType}:{log.entityId.slice(0, 12)}
                          {log.reason ? ` — ${log.reason}` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TacticalPanel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
