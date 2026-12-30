/**
 * Pure Twitch IRCv3 parser & command/event extractor (zero external dependencies).
 * Supports PRIVMSG (commands + bits cheers) and USERNOTICE (sub, resub, subgift).
 */

export interface ParsedIrcMessage {
  raw: string;
  tags: Record<string, string>;
  prefix: string | null;
  command: string;
  params: string[];
}

export type TwitchCommunityBadge = string;

export type BotActionEvent =
  | {
      kind: "command";
      command:
        | "pack"
        | "album"
        | "top"
        | "ayuda"
        | "regalar"
        | "sorteo"
        | "entrar"
        | "salir"
        | "web"
        | "cards";
      args: string[];
      channel: string;
      messageId: string;
      twitchId: string;
      username: string;
      displayName: string;
      communityBadge?: TwitchCommunityBadge;
      isModOrBroadcaster?: boolean;
    }
  | {
      kind: "twitch_reward";
      eventType: "subscribe" | "resub" | "submysterygift" | "cheer";
      channel: string;
      eventId: string;
      twitchId: string;
      username: string;
      displayName: string;
      bits?: number;
      giftCount?: number;
    };

function unescapeIrcTagValue(value: string): string {
  return value
    .replace(/\\s/g, " ")
    .replace(/\\:/g, ";")
    .replace(/\\r/g, "\r")
    .replace(/\\n/g, "\n")
    .replace(/\\\\/g, "\\");
}

export function parseIrcLine(rawLine: string): ParsedIrcMessage | null {
  const line = rawLine.replace(/\r?\n$/, "");
  if (!line.trim()) return null;

  let cursor = 0;
  const tags: Record<string, string> = {};

  // 1. Optional IRCv3 tags (@k=v;k2=v2 ...)
  if (line.startsWith("@")) {
    const spaceIdx = line.indexOf(" ");
    if (spaceIdx === -1) return null;
    const rawTags = line.slice(1, spaceIdx).split(";");
    for (const pair of rawTags) {
      const eqIdx = pair.indexOf("=");
      if (eqIdx === -1) {
        tags[pair] = "";
      } else {
        const key = pair.slice(0, eqIdx);
        const val = unescapeIrcTagValue(pair.slice(eqIdx + 1));
        tags[key] = val;
      }
    }
    cursor = spaceIdx + 1;
    while (cursor < line.length && line[cursor] === " ") cursor++;
  }

  // 2. Optional prefix (:nick!user@host)
  let prefix: string | null = null;
  if (line[cursor] === ":") {
    const spaceIdx = line.indexOf(" ", cursor);
    if (spaceIdx === -1) return null;
    prefix = line.slice(cursor + 1, spaceIdx);
    cursor = spaceIdx + 1;
    while (cursor < line.length && line[cursor] === " ") cursor++;
  }

  // 3. Command
  const nextSpace = line.indexOf(" ", cursor);
  const command = nextSpace === -1 ? line.slice(cursor) : line.slice(cursor, nextSpace);
  if (!command) return null;

  const params: string[] = [];
  if (nextSpace !== -1) {
    cursor = nextSpace + 1;
    while (cursor < line.length) {
      while (cursor < line.length && line[cursor] === " ") cursor++;
      if (cursor >= line.length) break;

      if (line[cursor] === ":") {
        params.push(line.slice(cursor + 1));
        break;
      }

      const sp = line.indexOf(" ", cursor);
      if (sp === -1) {
        params.push(line.slice(cursor));
        break;
      }
      params.push(line.slice(cursor, sp));
      cursor = sp + 1;
    }
  }

  return { raw: line, tags, prefix, command, params };
}

function extractLoginFromPrefix(prefix: string | null): string {
  if (!prefix) return "";
  const bang = prefix.indexOf("!");
  return (bang === -1 ? prefix : prefix.slice(0, bang)).toLowerCase();
}

const VC_SUBCOMMAND_ALIASES: Record<
  string,
  "pack" | "album" | "top" | "ayuda" | "regalar" | "sorteo" | "entrar" | "salir" | "web" | "cards"
> = {
  pack: "pack",
  sobre: "pack",
  album: "album",
  "álbum": "album",
  cartas: "album",
  saldo: "album",
  top: "top",
  ranking: "top",
  ayuda: "ayuda",
  help: "ayuda",
  comandos: "ayuda",
  regalar: "regalar",
  gift: "regalar",
  darsobre: "regalar",
  sorteo: "sorteo",
  sorteopack: "sorteo",
  sorteopacks: "sorteo",
  giveaway: "sorteo",
  entrar: "entrar",
  participar: "entrar",
  yo: "entrar",
  salir: "salir",
  abandonar: "salir",
  fuera: "salir",
  leave: "salir",
  web: "web",
  hub: "web",
  cards: "cards",
};

function parseCommunityBadgeFromTags(badgesTag: string | undefined): {
  communityBadge: TwitchCommunityBadge;
  isModOrBroadcaster: boolean;
} {
  const badges = (badgesTag ?? "").toLowerCase();
  if (badges.includes("broadcaster/")) {
    return { communityBadge: "BROADCASTER", isModOrBroadcaster: true };
  }

  const found: string[] = [];
  let isModOrBroadcaster = false;

  if (badges.includes("moderator/")) {
    found.push("MOD");
    isModOrBroadcaster = true;
  }
  if (badges.includes("vip/")) {
    found.push("VIP");
  }
  if (badges.includes("subscriber/") || badges.includes("founder/")) {
    found.push("SUBSCRIBER");
  }

  return {
    communityBadge: found.length > 0 ? found.join(",") : "FOLLOWER",
    isModOrBroadcaster,
  };
}

// Strip invisible characters appended by 7TV/BTTV/Chatterino anti-duplicate bypass (e.g. U+E0000, ZWSP)
const INVISIBLE_CHAT_CHARS_RE = /[\u034F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u{E0000}-\u{E007F}]/gu;

function stripInvisibleChatChars(value: string): string {
  return value.replace(INVISIBLE_CHAT_CHARS_RE, "").trim();
}

/**
 * Extracts actionable bot events (commands, 500+ bits cheers, subs/resubs/submysterygifts)
 * from a parsed Twitch IRCv3 message.
 */
export function extractBotEvents(
  parsed: ParsedIrcMessage,
  botUsernameLower: string,
): BotActionEvent[] {
  const events: BotActionEvent[] = [];

  if (parsed.command === "PRIVMSG") {
    const channel = parsed.params[0] ?? "";
    const text = stripInvisibleChatChars(parsed.params[1] ?? "");
    const username = extractLoginFromPrefix(parsed.prefix);
    if (!channel || !username || username === botUsernameLower) {
      return events;
    }

    const twitchId = (parsed.tags["user-id"] ?? "").trim();
    const displayName = (parsed.tags["display-name"] || username).trim();
    const messageId = (parsed.tags["id"] ?? "").trim();

    // Check Bits cheer (500+ bits grants 1 Special Pack per 500 bits)
    const bits = Number.parseInt(parsed.tags["bits"] ?? "0", 10);
    if (Number.isFinite(bits) && bits >= 500 && twitchId) {
      events.push({
        kind: "twitch_reward",
        eventType: "cheer",
        channel,
        eventId: messageId || `cheer-${twitchId}-${Date.now()}`,
        twitchId,
        username,
        displayName,
        bits,
      });
    }

    // Check chat commands: unified !vc <subcommand> + standalone !pack, !web, !hub, !cards
    if (text.startsWith("!")) {
      const parts = text.split(/\s+/);
      const rawCmd = (parts[0] ?? "").toLowerCase();
      let canonical:
        | "pack"
        | "album"
        | "top"
        | "ayuda"
        | "regalar"
        | "sorteo"
        | "entrar"
        | "salir"
        | "web"
        | "cards"
        | undefined;
      let commandArgs: string[] = [];

      if (rawCmd === "!pack") {
        canonical = "pack";
        commandArgs = parts.slice(1);
      } else if (rawCmd === "!entrar") {
        canonical = "entrar";
        commandArgs = parts.slice(1);
      } else if (rawCmd === "!salir") {
        canonical = "salir";
        commandArgs = parts.slice(1);
      } else if (rawCmd === "!web" || rawCmd === "!hub") {
        canonical = "web";
        commandArgs = parts.slice(1);
      } else if (rawCmd === "!cards") {
        canonical = "cards";
        commandArgs = parts.slice(1);
      } else if (rawCmd === "!vc") {
        const sub = (parts[1] ?? "").toLowerCase();
        canonical = sub ? (VC_SUBCOMMAND_ALIASES[sub] ?? "ayuda") : "ayuda";
        commandArgs = sub && VC_SUBCOMMAND_ALIASES[sub] ? parts.slice(2) : [];
      }

      if (canonical && twitchId) {
        const { communityBadge, isModOrBroadcaster } = parseCommunityBadgeFromTags(
          parsed.tags["badges"],
        );
        events.push({
          kind: "command",
          command: canonical,
          args: commandArgs,
          channel,
          messageId: messageId || `msg-${twitchId}-${Date.now()}`,
          twitchId,
          username,
          displayName,
          communityBadge,
          isModOrBroadcaster,
        });
      }
    }
  } else if (parsed.command === "USERNOTICE") {
    const channel = parsed.params[0] ?? "";
    const msgId = (parsed.tags["msg-id"] ?? "").toLowerCase();
    const twitchId = (parsed.tags["user-id"] ?? "").trim();
    const username = (parsed.tags["login"] ?? "").trim().toLowerCase();
    const displayName = (parsed.tags["display-name"] || username).trim();
    const eventId = (parsed.tags["id"] ?? "").trim();

    if (!channel || !twitchId || !username) {
      return events;
    }

    if (msgId === "sub") {
      events.push({
        kind: "twitch_reward",
        eventType: "subscribe",
        channel,
        eventId: eventId || `sub-${twitchId}-${Date.now()}`,
        twitchId,
        username,
        displayName,
      });
    } else if (msgId === "resub") {
      events.push({
        kind: "twitch_reward",
        eventType: "resub",
        channel,
        eventId: eventId || `resub-${twitchId}-${Date.now()}`,
        twitchId,
        username,
        displayName,
      });
    } else if (msgId === "submysterygift") {
      // Reward bulk gifted subs (5+ subs = 2 Elite packs per 5 subs, scaling with quantity)
      const giftCount = Number.parseInt(parsed.tags["msg-param-mass-gift-count"] ?? "0", 10);
      if (Number.isFinite(giftCount) && giftCount >= 5) {
        events.push({
          kind: "twitch_reward",
          eventType: "submysterygift",
          channel,
          eventId: eventId || `submysterygift-${twitchId}-${Date.now()}`,
          twitchId,
          username,
          displayName,
          giftCount,
        });
      }
    }
  }

  return events;
}
