import http from "node:http";
import crypto from "node:crypto";
import {
  parseSorteoArgs,
  pickRandomParticipant,
  rollRandomGiveawayPack,
  type GiveawayParticipant,
} from "./giveaway.ts";
import { extractBotEvents, parseIrcLine, type BotActionEvent } from "./irc-parser.ts";

const TWITCH_IRC_WS_URL = "wss://irc-ws.chat.twitch.tv:443";
const WATCH_TIME_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes -> +25 GC while stream is LIVE
const WATCH_TIME_HEARTBEAT_MS = 5 * 60 * 1000; // 5 minutes -> +5 watch_time_minutes while LIVE
const WEB_PULL_ALERTS_INTERVAL_MS = 5_000; // Poll web pack openings every 5s for Twitch chat

const IGNORED_CHAT_BOTS = new Set([
  "streamelements",
  "streamlabs",
  "nightbot",
  "moobot",
  "fossabot",
  "wizebot",
  "botrixoficial",
  "commanderroot",
  "anotherttvviewer",
  "electricallongboard",
  "lurxx",
  "virgoproz",
]);

function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Falta la variable de entorno obligatoria: ${name}`);
  }
  return val;
}

const config = {
  botUsername: requireEnv("TWITCH_BOT_USERNAME").toLowerCase().replace(/^@/, ""),
  oauthToken: (() => {
    const raw = requireEnv("TWITCH_BOT_OAUTH_TOKEN");
    return raw.startsWith("oauth:") ? raw : `oauth:${raw}`;
  })(),
  channel: requireEnv("TWITCH_CHANNEL").toLowerCase().replace(/^#/, "").replace(/^@/, ""),
  apiBaseUrl: (
    process.env.VALORANT_CARDS_API_URL?.trim() || "https://gutacrew.valorantcards.com"
  ).replace(/\/$/, ""),
  botApiKey: requireEnv("TWITCH_BOT_API_KEY"),
  healthPort: Number.parseInt(process.env.PORT ?? "8080", 10) || 8080,
};

// Lightweight in-memory anti-spam throttle (4s per user + command) and per-user !pack lock
const recentCommandHits = new Map<string, number>();
const inFlightPackUsers = new Set<string>();
function isThrottled(key: string, windowMs = 4_000): boolean {
  const now = Date.now();
  const prev = recentCommandHits.get(key) ?? 0;
  if (now - prev < windowMs) return true;
  recentCommandHits.set(key, now);
  if (recentCommandHits.size > 1000) {
    for (const [k, ts] of recentCommandHits.entries()) {
      if (now - ts > 60_000) recentCommandHits.delete(k);
    }
  }
  return false;
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code?: string; message?: string };
}

async function callPlatformApi<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; idempotencyKey?: string } = {},
): Promise<ApiEnvelope<T>> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.botApiKey}`,
    Accept: "application/json",
  };
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const canRetry = (options.method ?? "GET") === "GET" || Boolean(options.idempotencyKey);
  const maxAttempts = canRetry ? 2 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(`${config.apiBaseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(25_000),
      });

      const text = await res.text();
      if (res.status >= 502 && res.status <= 504 && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        continue;
      }

      try {
        return JSON.parse(text) as ApiEnvelope<T>;
      } catch {
        return {
          error: {
            code: `HTTP_${res.status}`,
            message: `Respuesta inesperada del servidor (HTTP ${res.status}).`,
          },
        };
      }
    } catch (err) {
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        continue;
      }
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      return {
        error: {
          code: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
          message: isTimeout
            ? "El servidor tardó demasiado en responder, intenta de nuevo en unos segundos."
            : "Error temporal de conexión con el servidor, intenta de nuevo en unos segundos.",
        },
      };
    }
  }

  return {
    error: {
      code: "UNKNOWN_ERROR",
      message: "No se pudo completar la petición en este momento.",
    },
  };
}

function sanitizeChatMessage(raw: string): string {
  const oneLine = raw.replace(/[\r\n]+/g, " ").trim();
  return oneLine.length > 480 ? `${oneLine.slice(0, 477)}...` : oneLine;
}

let activeWs: WebSocket | null = null;
let connectedSince: string | null = null;
let reconnectAttempt = 0;
const presentViewers = new Set<string>();

interface ActiveGiveawayState {
  channel: string;
  startedBy: string;
  packAlias: string | "aleatorio";
  packLabel: string;
  quantity: number;
  participants: Map<string, GiveawayParticipant>;
  endsAt: number;
  statusInterval: ReturnType<typeof setInterval> | null;
  endTimer: ReturnType<typeof setTimeout> | null;
}

let activeGiveaway: ActiveGiveawayState | null = null;

function clearActiveGiveawayTimers(g: ActiveGiveawayState) {
  if (g.statusInterval) clearInterval(g.statusInterval);
  if (g.endTimer) clearTimeout(g.endTimer);
}

async function resolveGiveawayWinner(g: ActiveGiveawayState) {
  clearActiveGiveawayTimers(g);
  activeGiveaway = null;

  const entries = Array.from(g.participants.values());
  const winner = pickRandomParticipant(entries);
  if (!winner) {
    sendChat(g.channel, `🎲 Sorteo finalizado sin participantes. ¡La próxima vez escribe !vc entrar!`);
    return;
  }

  const chosenPack =
    g.packAlias === "aleatorio"
      ? rollRandomGiveawayPack()
      : { alias: g.packAlias, label: g.packLabel };

  const res = await callPlatformApi<{ granted?: boolean; chatMessage?: string }>(
    "/api/v1/bot/packs/grant",
    {
      method: "POST",
      body: {
        targetUsername: winner.username,
        targetTwitchId: winner.twitchId,
        targetDisplayName: winner.displayName,
        quantity: g.quantity,
        packAlias: chosenPack.alias,
        giftedBy: g.startedBy,
        reasonLabel: "Premio de Sorteo en directo",
      },
    },
  );

  const cleanHost = config.apiBaseUrl.replace(/^https?:\/\//, "");
  if (res.data?.granted !== false && !res.error) {
    const qtyText = g.quantity === 1 ? "1x" : `${g.quantity}x`;
    const rouletteTag = g.packAlias === "aleatorio" ? " 🎰 (Ruleta aleatoria)" : "";
    sendChat(
      g.channel,
      `🎉 ¡GANADOR DEL SORTEO! Enhorabuena @${winner.displayName} (entre ${entries.length} participantes) → te llevas ${qtyText} ${chosenPack.label}${rouletteTag} · Canjéalo ya en ${cleanHost}/packs`,
    );
  } else {
    sendChat(
      g.channel,
      `🎉 ¡Ganador del sorteo: @${winner.displayName}! (${chosenPack.label}) — ${res.error?.message ?? "Revisa /admin si no se acreditó automáticamente."}`,
    );
  }
}

function trackViewer(username: string | undefined | null) {
  if (!username) return;
  const clean = username.trim().toLowerCase().replace(/^@/, "");
  if (!clean || clean === config.botUsername || IGNORED_CHAT_BOTS.has(clean)) return;
  presentViewers.add(clean);
}

function getCurrentWatchTimeBucketKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = now.getUTCMinutes() < 30 ? "00" : "30";
  return `${y}-${m}-${d}T${hh}:${mm}Z`;
}

async function runWatchTimeTick() {
  if (presentViewers.size === 0) return;
  const bucketKey = getCurrentWatchTimeBucketKey();
  const viewers = Array.from(presentViewers).slice(0, 500);
  const res = await callPlatformApi<{
    isLive: boolean;
    rewardGutocoins: number;
    rewardedCount: number;
    eligibleRegisteredCount: number;
  }>("/api/v1/bot/rewards/watch-time", {
    method: "POST",
    body: {
      channelLogin: config.channel,
      bucketKey,
      viewers,
    },
  });

  if (res.data) {
    if (res.data.isLive) {
      console.log(
        `[bot] ⏱️ Watch-time (${bucketKey}): +${res.data.rewardGutocoins} GC a ${res.data.rewardedCount}/${res.data.eligibleRegisteredCount} viewers registrados (presentes en sala: ${viewers.length})`,
      );
    } else {
      console.log(`[bot] ⏱️ Watch-time (${bucketKey}): canal offline, sin reparto.`);
    }
  } else if (res.error) {
    console.warn(`[bot] ⚠️ Error en watch-time: ${res.error.message ?? res.error.code}`);
  }
}

function sendRaw(line: string) {
  if (activeWs && activeWs.readyState === WebSocket.OPEN) {
    activeWs.send(line);
  }
}

const outboundChatQueue: string[] = [];
let outboundFlushTimer: ReturnType<typeof setTimeout> | null = null;
let lastSentChatAt = 0;

function flushOutboundChatQueue() {
  outboundFlushTimer = null;
  if (outboundChatQueue.length === 0) return;
  if (!activeWs || activeWs.readyState !== WebSocket.OPEN) {
    outboundFlushTimer = setTimeout(flushOutboundChatQueue, 500);
    return;
  }

  const elapsed = Date.now() - lastSentChatAt;
  if (elapsed < 350) {
    outboundFlushTimer = setTimeout(flushOutboundChatQueue, 350 - elapsed);
    return;
  }

  const nextLine = outboundChatQueue.shift();
  if (nextLine) {
    lastSentChatAt = Date.now();
    sendRaw(nextLine);
  }
  if (outboundChatQueue.length > 0) {
    outboundFlushTimer = setTimeout(flushOutboundChatQueue, 350);
  }
}

function sendChat(channel: string, message: string) {
  const clean = sanitizeChatMessage(message);
  if (!clean) return;
  const target = channel.startsWith("#") ? channel : `#${channel}`;
  outboundChatQueue.push(`PRIVMSG ${target} :${clean}`);
  if (outboundChatQueue.length > 50) {
    outboundChatQueue.shift();
  }
  if (!outboundFlushTimer) {
    flushOutboundChatQueue();
  }
}

async function handleActionEvent(event: BotActionEvent): Promise<void> {
  if (event.kind === "twitch_reward") {
    const res = await callPlatformApi<{ grantedCount: number; chatMessage: string }>(
      "/api/v1/bot/rewards/twitch-event",
      {
        method: "POST",
        body: {
          eventType: event.eventType,
          eventId: event.eventId,
          twitchId: event.twitchId,
          username: event.username,
          displayName: event.displayName,
          bits: event.bits,
          giftCount: event.giftCount,
        },
      },
    );

    if (res.data?.chatMessage) {
      sendChat(event.channel, res.data.chatMessage);
    } else if (res.error?.message) {
      console.error(`[bot] Reward error (${event.eventType}):`, res.error.message);
    }
    return;
  }

  // Command handling
  if (isThrottled(`${event.command}:${event.twitchId}`, event.command === "top" ? 8_000 : 4_000)) {
    return;
  }

  const cleanHost = config.apiBaseUrl.replace(/^https?:\/\//, "");

  if (event.command === "ayuda") {
    const modExtra = event.isModOrBroadcaster ? " · !vc regalar · !vc sorteo" : "";
    sendChat(
      event.channel,
      `@${event.displayName} 🎴 Comandos: !vc pack (o !pack, gratis c/10m) · !vc album · !vc top · !vc entrar / !vc salir (sorteos) · !web / !hub · !cards${modExtra} | Directo = +25 GC/30m · Sub = 1 pack · 5 Subs/500 Bits = 2 packs élite → ${cleanHost}`,
    );
    return;
  }

  if (event.command === "web") {
    sendChat(
      event.channel,
      `@${event.displayName} 🌐 Hub oficial de GutaCrew (proyectos, directo y comunidad): https://gutacrew.com`,
    );
    return;
  }

  if (event.command === "cards") {
    sendChat(
      event.channel,
      `@${event.displayName} 🎴 GutaCrew Cards — abre sobres, colecciona cartas y completa tu álbum: https://cards.gutacrew.com`,
    );
    return;
  }

  if (event.command === "entrar") {
    if (!activeGiveaway) return;
    if (IGNORED_CHAT_BOTS.has(event.username)) return;
    if (!activeGiveaway.participants.has(event.twitchId)) {
      activeGiveaway.participants.set(event.twitchId, {
        twitchId: event.twitchId,
        username: event.username,
        displayName: event.displayName,
      });
      console.log(
        `[bot] 🎟️ @${event.displayName} entró al sorteo (${activeGiveaway.participants.size} participantes)`,
      );
    }
    return;
  }

  if (event.command === "salir") {
    if (!activeGiveaway) return;
    if (activeGiveaway.participants.delete(event.twitchId)) {
      console.log(
        `[bot] 🚪 @${event.displayName} salió del sorteo (${activeGiveaway.participants.size} participantes)`,
      );
      sendChat(
        event.channel,
        `@${event.displayName} Has salido del sorteo actual (${activeGiveaway.participants.size} participantes).`,
      );
    }
    return;
  }

  if (event.command === "sorteo") {
    if (!event.isModOrBroadcaster) {
      sendChat(
        event.channel,
        `@${event.displayName} Solo @${config.channel} y moderadores pueden gestionar !vc sorteo.`,
      );
      return;
    }

    const parsed = parseSorteoArgs(event.args);

    if (parsed.action === "status") {
      if (!activeGiveaway) {
        sendChat(
          event.channel,
          `@${event.displayName} No hay ningún sorteo activo. Usa !vc sorteo [segundos|pack] para iniciar uno.`,
        );
        return;
      }
      const remSec = Math.max(0, Math.ceil((activeGiveaway.endsAt - Date.now()) / 1000));
      sendChat(
        event.channel,
        `🎲 Sorteo activo (${activeGiveaway.quantity}x ${activeGiveaway.packLabel}): ${activeGiveaway.participants.size} participantes · quedan ${remSec}s · Escribe !vc entrar para participar (o !vc salir).`,
      );
      return;
    }

    if (parsed.action === "cancel") {
      if (!activeGiveaway) {
        sendChat(event.channel, `@${event.displayName} No hay ningún sorteo activo para cancelar.`);
        return;
      }
      clearActiveGiveawayTimers(activeGiveaway);
      activeGiveaway = null;
      sendChat(event.channel, `❌ Sorteo cancelado por @${event.displayName}.`);
      return;
    }

    if (parsed.action === "close") {
      if (!activeGiveaway) {
        sendChat(event.channel, `@${event.displayName} No hay ningún sorteo activo para cerrar.`);
        return;
      }
      await resolveGiveawayWinner(activeGiveaway);
      return;
    }

    if (parsed.action === "global_drop") {
      const candidates = Array.from(presentViewers)
        .filter(
          (u) => u !== config.channel && u !== config.botUsername && !IGNORED_CHAT_BOTS.has(u),
        )
        .slice(0, 30);
      if (candidates.length === 0) {
        sendChat(
          event.channel,
          `@${event.displayName} No hay espectadores activos registrados aún en el chat para el drop global.`,
        );
        return;
      }
      let grantedCount = 0;
      for (const viewerUsername of candidates) {
        const chosenPack =
          parsed.packAlias === "aleatorio"
            ? rollRandomGiveawayPack()
            : { alias: parsed.packAlias, label: parsed.packLabel };
        const res = await callPlatformApi<{ granted?: boolean }>("/api/v1/bot/packs/grant", {
          method: "POST",
          body: {
            targetUsername: viewerUsername,
            quantity: parsed.quantity,
            packAlias: chosenPack.alias,
            giftedBy: event.displayName,
            reasonLabel: "Drop Global en directo",
          },
        });
        if (res.data?.granted !== false && !res.error) {
          grantedCount += 1;
        }
      }
      const qtyText = parsed.quantity === 1 ? "1x" : `${parsed.quantity}x`;
      sendChat(
        event.channel,
        `🌍 ¡DROP GLOBAL DE PACKS! @${event.displayName} ha repartido ${qtyText} ${parsed.packLabel} a ${grantedCount} espectadores activos del chat → Canjéalo en ${cleanHost}/packs`,
      );
      return;
    }

    if (parsed.action === "instant") {
      const candidates = Array.from(presentViewers).filter(
        (u) => u !== config.channel && u !== config.botUsername && !IGNORED_CHAT_BOTS.has(u),
      );
      const winnerUsername = pickRandomParticipant(candidates);
      if (!winnerUsername) {
        sendChat(
          event.channel,
          `@${event.displayName} No hay espectadores activos registrados aún en el chat para el sorteo instantáneo.`,
        );
        return;
      }
      const chosenPack =
        parsed.packAlias === "aleatorio"
          ? rollRandomGiveawayPack()
          : { alias: parsed.packAlias, label: parsed.packLabel };
      const res = await callPlatformApi<{ granted?: boolean; chatMessage?: string }>(
        "/api/v1/bot/packs/grant",
        {
          method: "POST",
          body: {
            targetUsername: winnerUsername,
            quantity: parsed.quantity,
            packAlias: chosenPack.alias,
            giftedBy: event.displayName,
            reasonLabel: "Drop Sorpresa en directo",
          },
        },
      );
      if (res.data?.granted !== false && !res.error) {
        const qtyText = parsed.quantity === 1 ? "1x" : `${parsed.quantity}x`;
        sendChat(
          event.channel,
          `⚡ ¡DROP SORPRESA! @${winnerUsername} ha sido elegido al azar en el chat y gana ${qtyText} ${chosenPack.label} → ${cleanHost}/packs`,
        );
      } else {
        sendChat(
          event.channel,
          `@${event.displayName} ${res.data?.chatMessage ?? res.error?.message ?? "No se pudo entregar el drop."}`,
        );
      }
      return;
    }

    // Start a new timed giveaway
    if (activeGiveaway) {
      sendChat(
        event.channel,
        `@${event.displayName} Ya hay un sorteo en curso (${activeGiveaway.participants.size} participantes). Usa !vc sorteo cerrar o !vc sorteo cancelar.`,
      );
      return;
    }

    const durationMs = parsed.durationSeconds * 1000;
    const giveaway: ActiveGiveawayState = {
      channel: event.channel,
      startedBy: event.displayName,
      packAlias: parsed.packAlias,
      packLabel: parsed.packLabel,
      quantity: parsed.quantity,
      participants: new Map(),
      endsAt: Date.now() + durationMs,
      statusInterval: null,
      endTimer: null,
    };

    giveaway.statusInterval = setInterval(() => {
      if (activeGiveaway !== giveaway) return;
      const remSec = Math.max(0, Math.ceil((giveaway.endsAt - Date.now()) / 1000));
      if (remSec <= 1) return;
      sendChat(
        giveaway.channel,
        `🎲 Sorteo activo (${giveaway.quantity}x ${giveaway.packLabel}): ${giveaway.participants.size} participantes · quedan ${remSec}s · Escribe !vc entrar para participar (o !vc salir).`,
      );
    }, 10_000);

    giveaway.endTimer = setTimeout(() => {
      if (activeGiveaway === giveaway) {
        void resolveGiveawayWinner(giveaway).catch((err) => {
          console.error("[bot] Error resolviendo sorteo:", err);
        });
      }
    }, durationMs);

    activeGiveaway = giveaway;
    const qtyText = parsed.quantity === 1 ? "1x" : `${parsed.quantity}x`;
    sendChat(
      event.channel,
      `🎲 ¡SORTEO ABIERTO (${parsed.durationSeconds}s)! Premio: ${qtyText} ${parsed.packLabel} · Escribe !vc entrar en el chat para participar (gratis) 🎁`,
    );
    return;
  }

  if (event.command === "regalar") {
    if (!event.isModOrBroadcaster) {
      sendChat(event.channel, `@${event.displayName} Solo @${config.channel} y moderadores pueden usar !vc regalar.`);
      return;
    }
    const targetRaw = event.args[0]?.trim() ?? "";
    const qtyRaw = Number.parseInt(event.args[1] ?? "1", 10);
    const packAlias = event.args[2]?.trim() || "basico";
    if (!targetRaw) {
      sendChat(
        event.channel,
        `@${event.displayName} Uso: !vc regalar @usuario <cantidad> [basico|platino|diamante|ascenso|inmortal|radiante|elegir]`,
      );
      return;
    }
    const res = await callPlatformApi<{ chatMessage: string }>("/api/v1/bot/packs/grant", {
      method: "POST",
      body: {
        targetUsername: targetRaw,
        quantity: Number.isFinite(qtyRaw) ? Math.max(1, Math.min(20, qtyRaw)) : 1,
        packAlias,
        giftedBy: event.displayName,
      },
    });
    if (res.data?.chatMessage) {
      sendChat(event.channel, res.data.chatMessage);
    } else if (res.error?.message) {
      sendChat(event.channel, `@${event.displayName} ${res.error.message}`);
    }
    return;
  }

  if (event.command === "top") {
    const res = await callPlatformApi<{ chatMessage: string }>("/api/v1/bot/leaderboard?limit=5");
    if (res.data?.chatMessage) {
      sendChat(event.channel, res.data.chatMessage);
    }
    return;
  }

  if (event.command === "album") {
    const q = new URLSearchParams({ displayName: event.displayName });
    const res = await callPlatformApi<{ chatMessage: string }>(
      `/api/v1/bot/users/${encodeURIComponent(event.twitchId)}/summary?${q.toString()}`,
    );
    if (res.data?.chatMessage) {
      sendChat(event.channel, res.data.chatMessage);
    } else if (res.error?.message) {
      sendChat(event.channel, `@${event.displayName} ${res.error.message}`);
    }
    return;
  }

  if (event.command === "pack") {
    if (inFlightPackUsers.has(event.twitchId)) {
      return;
    }
    inFlightPackUsers.add(event.twitchId);
    try {
      const packArg = event.args[0]?.trim() || "";
      const idemKey =
        event.messageId && event.messageId.length >= 8 ? event.messageId : crypto.randomUUID();
      const res = await callPlatformApi<{ chatMessage: string }>("/api/v1/bot/packs/open", {
        method: "POST",
        idempotencyKey: idemKey,
        body: {
          twitchId: event.twitchId,
          username: event.username,
          displayName: event.displayName,
          packCode: packArg || undefined,
          communityBadge: event.communityBadge,
          messageId: idemKey,
        },
      });

      if (res.data?.chatMessage) {
        sendChat(event.channel, res.data.chatMessage);
      } else if (res.error?.message) {
        sendChat(event.channel, `@${event.displayName} ${res.error.message}`);
      } else {
        sendChat(
          event.channel,
          `@${event.displayName} ⚠️ No se pudo abrir el pack ahora mismo, inténtalo de nuevo en unos segundos.`,
        );
      }
    } finally {
      inFlightPackUsers.delete(event.twitchId);
    }
  }
}

function connectToTwitchIrc() {
  console.log(
    `[bot] Conectando como @${config.botUsername} al canal #${config.channel} (${config.apiBaseUrl})...`,
  );

  const ws = new WebSocket(TWITCH_IRC_WS_URL);
  activeWs = ws;

  ws.addEventListener("open", () => {
    reconnectAttempt = 0;
    connectedSince = new Date().toISOString();
    sendRaw("CAP REQ :twitch.tv/membership twitch.tv/tags twitch.tv/commands");
    sendRaw(`PASS ${config.oauthToken}`);
    sendRaw(`NICK ${config.botUsername}`);
    sendRaw(`JOIN #${config.channel}`);
    console.log(`[bot] Conectado y escuchando en #${config.channel}`);
    void pollWebPullAlerts().catch(() => undefined);
  });

  ws.addEventListener("message", (ev) => {
    const rawChunk = typeof ev.data === "string" ? ev.data : String(ev.data);
    const lines = rawChunk.split("\r\n");

    for (const line of lines) {
      if (!line) continue;
      if (line.startsWith("PING ")) {
        sendRaw(line.replace("PING ", "PONG "));
        continue;
      }

      const parsed = parseIrcLine(line);
      if (!parsed) continue;

      if (parsed.command === "NOTICE" && parsed.params[1]?.includes("Login authentication failed")) {
        console.error(
          "[bot] ERROR: Token OAuth de Twitch inválido o expirado. Genera uno nuevo para la cuenta del bot.",
        );
      }

      // Track viewers present in chat for 30-min (+25 GC) watch-time rewards
      if (parsed.command === "353") {
        const namesList = parsed.params[parsed.params.length - 1] ?? "";
        for (const n of namesList.split(/\s+/)) trackViewer(n);
      } else if (parsed.command === "JOIN" && parsed.prefix) {
        trackViewer(parsed.prefix.split("!")[0]);
      } else if (parsed.command === "PART" && parsed.prefix) {
        const leftUser = parsed.prefix.split("!")[0]?.toLowerCase();
        if (leftUser) presentViewers.delete(leftUser);
      } else if (parsed.command === "PRIVMSG") {
        trackViewer(parsed.tags["login"] || parsed.prefix?.split("!")[0]);
      }

      const actions = extractBotEvents(parsed, config.botUsername);
      for (const action of actions) {
        void handleActionEvent(action).catch((err) => {
          console.error("[bot] Error procesando evento:", err);
        });
      }
    }
  });

  ws.addEventListener("close", (ev) => {
    connectedSince = null;
    reconnectAttempt += 1;
    const delayMs = Math.min(30_000, 1_500 * Math.pow(2, Math.min(reconnectAttempt, 5)));
    console.warn(
      `[bot] Conexión cerrada (code=${ev.code}). Reintentando en ${Math.round(delayMs / 1000)}s...`,
    );
    setTimeout(connectToTwitchIrc, delayMs);
  });

  ws.addEventListener("error", (err) => {
    console.error("[bot] Error de WebSocket Twitch:", err);
  });
}

// Lightweight HTTP health endpoint for 24/7 cloud hosts (Railway, Render, Fly.io, Koyeb)
const healthServer = http.createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        bot: config.botUsername,
        channel: `#${config.channel}`,
        connected: activeWs?.readyState === WebSocket.OPEN,
        connectedSince,
        trackedViewers: presentViewers.size,
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end("Not Found");
});

healthServer.listen(config.healthPort, () => {
  console.log(`[bot] Health server activo en :${config.healthPort}/health`);
});

// Verify TWITCH_BOT_API_KEY against valorantcards.com on startup
void callPlatformApi<{ chatMessage?: string }>("/api/v1/bot/leaderboard?limit=1").then((res) => {
  if (res.data) {
    console.log(`[bot] ✅ Conexión autenticada con ${config.apiBaseUrl} (TWITCH_BOT_API_KEY OK)`);
  } else {
    console.error(
      `[bot] ❌ Error validando TWITCH_BOT_API_KEY contra ${config.apiBaseUrl}: ${res.error?.message ?? res.error?.code ?? "Error desconocido"}`,
    );
  }
});

const seenWebPullAlertIds = new Set<string>();
let webPullAlertsInitialized = false;
let lastKnownSiteOnline: boolean | null = null;

async function pollWebPullAlerts() {
  if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;
  const res = await callPlatformApi<{
    alerts: Array<{ id: string; rarityCode: string; chatMessage: string }>;
    siteStatus?: {
      isOnline: boolean;
      reason: "MANUAL" | "STREAM_OFFLINE" | "SCHEDULED_CLOSE" | null;
      closeAtTime: string | null;
    };
  }>("/api/v1/bot/alerts/web-pulls");

  if (res.data?.siteStatus) {
    const { isOnline, reason, closeAtTime } = res.data.siteStatus;
    if (lastKnownSiteOnline === null) {
      lastKnownSiteOnline = isOnline;
      console.log(
        `[bot] 📡 Estado inicial de la web: ${isOnline ? "ONLINE" : `OFFLINE (${reason ?? "MANUAL"})`}`,
      );
    } else if (lastKnownSiteOnline !== isOnline) {
      lastKnownSiteOnline = isOnline;
      if (isOnline) {
        const closeSuffix = closeAtTime ? ` (abierta hoy hasta las ${closeAtTime})` : "";
        console.log("[bot] 🟢 Web pasó a ONLINE — anunciando en el chat de Twitch");
        sendChat(
          config.channel,
          `🟢 ¡GUTACREW CARDS ya está ONLINE! Entra a abrir tus packs gratis cada 10 min y completar tu álbum${closeSuffix} → ${config.apiBaseUrl}`,
        );
      } else {
        console.log(`[bot] 🔴 Web pasó a OFFLINE (${reason ?? "MANUAL"}) — anunciando en el chat`);
        const offlineMsg =
          reason === "SCHEDULED_CLOSE" && closeAtTime
            ? `🔴 GUTACREW CARDS ha cerrado automáticamente a las ${closeAtTime}. ¡Gracias por abrir packs hoy, tus cartas y saldo siguen a salvo hasta el próximo directo!`
            : `🔴 GUTACREW CARDS se ha cerrado por hoy / entrado en mantenimiento. ¡Tus cartas, packs y saldo siguen a salvo hasta el próximo directo!`;
        sendChat(config.channel, offlineMsg);
      }
    }
  }

  if (!res.data?.alerts) return;

  if (!webPullAlertsInitialized) {
    webPullAlertsInitialized = true;
    for (const alert of res.data.alerts) {
      seenWebPullAlertIds.add(alert.id);
    }
    return;
  }

  for (const alert of res.data.alerts) {
    if (!seenWebPullAlertIds.has(alert.id)) {
      seenWebPullAlertIds.add(alert.id);
      sendChat(config.channel, alert.chatMessage);
    }
  }

  if (seenWebPullAlertIds.size > 400) {
    const recent = Array.from(seenWebPullAlertIds).slice(-200);
    seenWebPullAlertIds.clear();
    for (const id of recent) seenWebPullAlertIds.add(id);
  }
}

async function runWatchTimeHeartbeat() {
  if (presentViewers.size === 0) return;
  const now = new Date();
  const bucketKey = `hb-${now.toISOString().slice(0, 16)}`;
  const viewers = Array.from(presentViewers).slice(0, 500);
  const res = await callPlatformApi<{
    isLive: boolean;
    rewardedCount: number;
  }>("/api/v1/bot/rewards/watch-time", {
    method: "POST",
    body: {
      mode: "heartbeat",
      minutesDelta: 5,
      channelLogin: config.channel,
      bucketKey,
      viewers,
    },
  });

  if (res.data?.isLive && res.data.rewardedCount > 0) {
    console.log(
      `[bot] ⏱️ Watch-time heartbeat: +5 min a ${res.data.rewardedCount} viewers registrados en directo`,
    );
  }
}

// Award +25 GC every 30 minutes to registered viewers watching while the stream is LIVE
const watchTimeTimer = setInterval(() => {
  void runWatchTimeTick().catch((err) => {
    console.error("[bot] Error en ciclo watch-time:", err);
  });
}, WATCH_TIME_INTERVAL_MS);

// Increment +5 watch_time_minutes every 5 minutes while LIVE for the 30-min pack unlock gate
const watchTimeHeartbeatTimer = setInterval(() => {
  void runWatchTimeHeartbeat().catch((err) => {
    console.error("[bot] Error en heartbeat watch-time:", err);
  });
}, WATCH_TIME_HEARTBEAT_MS);

// Announce web pack openings live in Twitch chat
const webPullAlertsTimer = setInterval(() => {
  void pollWebPullAlerts().catch((err) => {
    console.error("[bot] Error consultando alertas web:", err);
  });
}, WEB_PULL_ALERTS_INTERVAL_MS);

connectToTwitchIrc();

function shutdown(signal: string) {
  console.log(`[bot] Señal ${signal} recibida, cerrando conexión...`);
  try {
    if (activeGiveaway) {
      clearActiveGiveawayTimers(activeGiveaway);
      activeGiveaway = null;
    }
    clearInterval(watchTimeTimer);
    clearInterval(watchTimeHeartbeatTimer);
    clearInterval(webPullAlertsTimer);
    activeWs?.close();
    healthServer.close();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
