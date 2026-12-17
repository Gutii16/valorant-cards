import { describe, expect, it } from "vitest";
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
      "@display-name=SofCheese3;id=msg-22222222;user-id=554433 :sofcheese3!sofcheese3@sofcheese3.tmi.twitch.tv PRIVMSG #gutaardo16_ :!album",
    );
    expect(extractBotEvents(albumParsed!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "album",
      twitchId: "554433",
    });

    const topParsed = parseIrcLine(
      "@display-name=SofCheese3;id=msg-33333333;user-id=554433 :sofcheese3!sofcheese3@sofcheese3.tmi.twitch.tv PRIVMSG #gutaardo16_ :!top",
    );
    expect(extractBotEvents(topParsed!, botNick)[0]).toMatchObject({
      kind: "command",
      command: "top",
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

  it("detects Twitch sub, resub, and subgift USERNOTICE events", () => {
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

    const giftLine = parseIrcLine(
      "@display-name=Generoso;id=ev-sub-3;login=generoso;msg-id=subgift;user-id=999 :tmi.twitch.tv USERNOTICE #gutaardo16_",
    );
    expect(extractBotEvents(giftLine!, botNick)[0]).toMatchObject({
      kind: "twitch_reward",
      eventType: "subgift",
      twitchId: "999",
    });
  });
});
