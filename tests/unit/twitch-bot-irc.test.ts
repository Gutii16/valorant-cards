import { describe, expect, it } from "vitest";
import {
  GIVEAWAY_RANDOM_PACK_POOL,
  parseSorteoArgs,
  pickRandomParticipant,
  rollRandomGiveawayPack,
} from "../../twitch-bot/src/giveaway";
import { extractBotEvents, parseIrcLine } from "../../twitch-bot/src/irc-parser";

describe("Standalone Twitch Bot IRCv3 parser & event extractor", () => {
  const botNick = "bot_gutaardo16";

  it("parses !pack, !album, !top and !ayuda commands with Twitch user-id and display-name", () => {
    const raw =
      "@badge-info=;badges=subscriber/3;display-name=GutaFan;id=msg-12345678;user-id=998877 :gutafan!gutafan@gutafan.tmi.twitch.tv PRIVMSG #gutaardo16_ :!pack premium";
    const parsed = parseIrcLine(raw);
    expect(parsed).not.toBeNull();

    const events = extractBotEvents(parsed!, botNick);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: "command",
      command: "pack",
      args: ["premium"],
      channel: "#gutaardo16_",
      twitchId: "998877",
      username: "gutafan",
      displayName: "GutaFan",
      messageId: "msg-12345678",
    });

    const albumParsed = parseIrcLine(
      "@display-name=SofCheese3;id=msg-22222222;user-id=554433 :sofcheese3!sofcheese3@sofcheese3.tmi.twitch.tv PRIVMSG #gutaardo16_ :!vc album",
    );
    expect(extractBotEvents(albumParsed!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "album",
      twitchId: "554433",
    });

    const topParsed = parseIrcLine(
      "@display-name=SofCheese3;id=msg-33333333;user-id=554433 :sofcheese3!sofcheese3@sofcheese3.tmi.twitch.tv PRIVMSG #gutaardo16_ :!vc top",
    );
    expect(extractBotEvents(topParsed!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "top",
    });

    // 7TV / Chatterino / BTTV anti-duplicate invisible U+E0000 character after !pack
    const invisibleSuffixParsed = parseIrcLine(
      "@display-name=GutaFan;id=msg-44444444;user-id=998877 :gutafan!gutafan@gutafan.tmi.twitch.tv PRIVMSG #gutaardo16_ :!pack \u{E0000}",
    );
    expect(extractBotEvents(invisibleSuffixParsed!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "pack",
      args: [],
    });
  });

  it("ignores messages sent by the bot itself to prevent infinite loops", () => {
    const selfMsg = parseIrcLine(
      "@display-name=bot_gutaardo16;id=msg-self;user-id=111 :bot_gutaardo16!bot_gutaardo16@bot_gutaardo16.tmi.twitch.tv PRIVMSG #gutaardo16_ :!pack",
    );
    expect(extractBotEvents(selfMsg!, botNick)).toHaveLength(0);
  });

  it("detects 500+ Bits cheers and ignores cheers under 500 bits", () => {
    const smallCheer = parseIrcLine(
      "@bits=250;display-name=Viewer1;id=ch-1;user-id=123 :viewer1!viewer1@viewer1.tmi.twitch.tv PRIVMSG #gutaardo16_ :Cheer250 hola!",
    );
    expect(extractBotEvents(smallCheer!, botNick)).toHaveLength(0);

    const bigCheer = parseIrcLine(
      "@bits=500;display-name=Viewer2;id=ch-2;user-id=456 :viewer2!viewer2@viewer2.tmi.twitch.tv PRIVMSG #gutaardo16_ :Cheer500 vamos!",
    );
    const events = extractBotEvents(bigCheer!, botNick);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "cheer",
      twitchId: "456",
      bits: 500,
    });
  });

  it("detects Twitch sub, resub, and 5+ submysterygift USERNOTICE events while ignoring <5 gifts and individual subgift", () => {
    const subLine = parseIrcLine(
      "@display-name=NuevoSub;id=ev-sub-1;login=nuevosub;msg-id=sub;user-id=777 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(subLine!, botNick)[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "subscribe",
      twitchId: "777",
      username: "nuevosub",
      displayName: "NuevoSub",
    });

    const resubLine = parseIrcLine(
      "@display-name=FielSub;id=ev-sub-2;login=fielsub;msg-id=resub;user-id=888 :tmi.twitch.tv USERNOTICE #gutaardo16_ :6 meses!",
    );
    expect(extractBotEvents(resubLine!, botNick)[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "resub",
      twitchId: "888",
    });

    const singleGiftLine = parseIrcLine(
      "@display-name=Generoso;id=ev-sub-3;login=generoso;msg-id=subgift;user-id=999 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(singleGiftLine!, botNick)).toHaveLength(0);

    const smallMassGift = parseIrcLine(
      "@display-name=Generoso;id=ev-sub-4;login=generoso;msg-id=submysterygift;msg-param-mass-gift-count=3;user-id=999 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(smallMassGift!, botNick)).toHaveLength(0);

    const fiveMassGift = parseIrcLine(
      "@display-name=Generoso;id=ev-sub-5;login=generoso;msg-id=submysterygift;msg-param-mass-gift-count=5;user-id=999 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(fiveMassGift!, botNick)[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "submysterygift",
      twitchId: "999",
      giftCount: 5,
    });

    const tenMassGift = parseIrcLine(
      "@display-name=Generoso;id=ev-sub-6;login=generoso;msg-id=submysterygift;msg-param-mass-gift-count=10;user-id=999 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(tenMassGift!, botNick)[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "submysterygift",
      twitchId: "999",
      giftCount: 10,
    });
  });

  it("parses !vc sorteo, !vc entrar and !vc salir commands and giveaway roulette weights", () => {
    const startLine = parseIrcLine(
      "@badges=broadcaster/1;display-name=gutaardo16_;id=msg-sorteo-1;user-id=1001 :gutaardo16_!gutaardo16_@gutaardo16_.tmi.twitch.tv PRIVMSG #gutaardo16_ :!vc sorteo inmortal 2 45",
    );
    expect(extractBotEvents(startLine!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "sorteo",
      args: ["inmortal", "2", "45"],
      isModOrBroadcaster: true,
    });

    const enterLine = parseIrcLine(
      "@display-name=Viewer99;id=msg-entrar-1;user-id=2002 :viewer99!viewer99@viewer99.tmi.twitch.tv PRIVMSG #gutaardo16_ :!vc entrar",
    );
    expect(extractBotEvents(enterLine!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "entrar",
      twitchId: "2002",
      username: "viewer99",
    });

    const leaveLine = parseIrcLine(
      "@display-name=Viewer99;id=msg-salir-1;user-id=2002 :viewer99!viewer99@viewer99.tmi.twitch.tv PRIVMSG #gutaardo16_ :!vc salir",
    );
    expect(extractBotEvents(leaveLine!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "salir",
      twitchId: "2002",
      username: "viewer99",
    });

    expect(parseSorteoArgs([])).toEqual({
      action: "start",
      packAlias: "aleatorio",
      packLabel: "Pack Aleatorio (Ruleta)",
      quantity: 1,
      durationSeconds: 60,
    });
    expect(parseSorteoArgs(["90"])).toMatchObject({
      action: "start",
      packAlias: "aleatorio",
      durationSeconds: 90,
    });
    expect(parseSorteoArgs(["inmortal", "2", "45"])).toEqual({
      action: "start",
      packAlias: "inmortal",
      packLabel: "Pack Sangre Inmortal",
      quantity: 2,
      durationSeconds: 45,
    });
    expect(parseSorteoArgs(["cerrar"])).toEqual({ action: "close" });
    expect(parseSorteoArgs(["ya", "radiante"])).toEqual({
      action: "instant",
      packAlias: "radiante",
      packLabel: "Pack Top 1 Radiante",
      quantity: 1,
    });

    const totalWeight = GIVEAWAY_RANDOM_PACK_POOL.reduce((acc, p) => acc + p.weight, 0);
    expect(totalWeight).toBe(100);
    expect(rollRandomGiveawayPack(() => 0).alias).toBe("basico");
    expect(rollRandomGiveawayPack(() => 99).alias).toBe("radiante");
    expect(pickRandomParticipant(["a", "b", "c"], () => 1)).toBe("b");
    expect(pickRandomParticipant([])).toBeNull();
  });
});
