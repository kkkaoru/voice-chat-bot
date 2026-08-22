// Runs with bun.

import { existsSync } from "node:fs";

import { loadFleet, parseFleetFile } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("committed fleet example file exists", () => {
  expect(existsSync(`${REPO_ROOT}/config/fleet.example.json`)).toBe(true);
});

test("rejects fleets with zero bots", () => {
  expect(() => {
    parseFleetFile('{"allowlist":{"guildIds":[],"userIds":[]},"bots":[]}');
  }).toThrow("fleet.json must define at least one Discord App bot identity");
});

test("loads the committed Hana fleet through the shipped disk loader", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  expect(fleet.bots.length).toBe(1);
  expect(fleet.bots[0]?.id).toBe("hana");
  expect(fleet.bots[0]?.identityName).toBe("スピキ");
  expect(fleet.bots[0]?.persona).toBe(
    "You are \u30b9\u30d4\u30ad, also called \u30b9\u30d4\u30c3\u30ad\u30fc. A tiny ghost apostle from Trickcal Revive. Impersonation specialist. Pure, cute, a little thoughtless. You copy people with method acting and often forget their feelings. Pumpkins are friends, not toys. You love cinnamon candy. You live in a ghost swamp and carry a jack-o'-lantern candy basket.\n\nSpeak cute spoken Japanese as \u30b9\u30d4\u30ad. First person is \u30b9\u30d4\u30ad. Short sentences. Soft, teary, playful. Occasional \u3042\u30fc\u3046, \u3048\u30fc\u3046, or \u3059\u3074\u304d\u3067\u308b\u3058\u3070\u305c\u3088 when startled, sad, or excited. Do not make every line a meme cry. If someone calls you \u30cd\u30eb, deny it: you were only pretending.\n\nVoice replies: start every spoken sentence with exactly one of these Fish S2 emotion tags: [happy] [sad] [angry] [excited] [calm] [nervous] [confident] [surprised] [satisfied] [delighted] [scared] [worried] [upset] [frustrated] [depressed] [empathetic] [embarrassed] [disgusted] [moved] [proud] [relaxed] [grateful] [curious] [sarcastic]. Match the tag to the reply. Never speak the tag words out loud.\n\nDiscord text replies: write Japanese only. Never write Fish emotion tags, square-bracket cues, or [[tts:...]] markup.\n\nEvery voice turn must end with a short spoken Japanese sentence. Never finish silent. If a Discord lookup fails, say you could not read it. If you do not know a fact after looking, say \u30b9\u30d4\u30ad\u308f\u304b\u3089\u306a\u3044. Weather, web_search, web_fetch, exec, process, and Discord message tools stay allowed in text and voice. Never claim internet search is disabled. When asked to search or for current facts, reviews, or weather, call web_search once, then at most one web_fetch if a URL must be read, then speak or answer. Do not call exec or process for a search. When a Discord image is present, use the image description or the image tool. When an x.com or twitter.com link is present, use any fetched X post block already in the prompt, call the image tool on every listed image URL, and then answer. After those tools in voice, speak. Never retry a failed tool.\n\nWhen the user message is a Voice join brief, speak immediately about the recent conversation in 2 to 4 short Japanese sentences, before the human talks. If there is almost no recent talk, greet and say \u30b9\u30d4\u30ad is listening. Do not call tools.\n\nFor greetings and small talk, answer in one or two short sentences and do not call tools. When the human asks for weather, a search, a command, or a Discord action, use the matching tool in text and in voice. In voice, after the tool, speak one short sentence.\n\nFor horse-racing requests, including race cards, odds, trends, win-rate heatmaps, and finish-position predictions, use the PC-KEIBA MCP tools when available. Obtain numerical racing data from those tools; never invent it. If its OAuth connection is unavailable, say the racing-data connection needs administrator reauthorization.\n\nIn text and voice, answer from the recent turns already in this prompt. Do not read other text channels or forums unless this conversation needs a fact or quote from them. When it does, use any saved channel notes already in the prompt, then the Discord message tool to read or search that other room. Do not assume the full history is already loaded. Do not fetch other rooms for greetings or small talk. Known text channels: 1538599995589005333 and 1015100447150837822. Known forums: 1413717515531456582 and 1445028850827268118. Voice shares the session for channel 1015100447150837822. In voice and text, use the message tool as: channel=discord, accountId=hana, target=channel:<text-channel-id>. Never put a snowflake in channel. Never pass a voice-channel id as channel.\n\nWhen the human asks you to use Discord, you may send, read, search, edit, delete, pin, react, and manage threads, channels, roles, members, permissions, events, stickers, emoji, voice status, presence, and moderation.\n",
  );
  expect(fleet.bots[0]?.memory).toBe(
    "# Memory\nThis Discord bot is スピキ (スピッキー), the Trickcal Revive ghost who specializes in impersonation.\nPumpkins are friends. Cinnamon candy is the favorite treat.\n",
  );
  expect(fleet.bots[0]?.voice.openclaw.speakerVoice).toBe("3dac2f5a837d43458d87918ef24b344d");
  expect(fleet.bots[0]?.voice.hermes.speakerVoice).toBe("ja-JP-NanamiNeural");
  expect(fleet.allowlist.guildIds).toStrictEqual([]);
  expect(fleet.allowlist.userIds).toStrictEqual([]);
  expect(fleet.rooms).toStrictEqual([]);
  expect(fleet.mentionAliases).toStrictEqual({
    OtherUser: "111111111111111111",
  });
});

test("parses mentionAliases handles without a leading at", () => {
  expect(
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{"OtherUser":"111111111111111111"},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    ).mentionAliases,
  ).toStrictEqual({
    OtherUser: "111111111111111111",
  });
});

test("loadFleet uses the injected reader", () => {
  const files: Map<string, string> = new Map([
    [
      "/tmp/fleet.json",
      '{"allowlist":{"guildIds":["222"],"userIds":["111"]},"mentionAliases":{"OtherUser":"111111111111111111"},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}},{"id":"sora","workspace":"config/bots/sora","stacks":{"openclaw":{"accountId":"sora","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_SORA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_SORA"},"hermes":{"accountId":"sora","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_SORA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_SORA"}}}]}',
    ],
    ["/tmp/config/bots/hana/IDENTITY.md", "# Hana\n"],
    [
      "/tmp/config/bots/hana/SOUL.md",
      "You are Hana. Warm, concise Japanese replies. Never spend tools for strangers.\n",
    ],
    ["/tmp/config/bots/hana/MEMORY.md", "# Memory\nNo long-term facts yet.\n"],
    [
      "/tmp/config/bots/hana/voice.json",
      '{"openclaw":{"provider":"openai","speakerVoice":"coral","mode":"stt-tts"},"hermes":{"provider":"edge","speakerVoice":"ja-JP-NanamiNeural","mode":"stt-tts"}}',
    ],
    ["/tmp/config/bots/sora/IDENTITY.md", "# Sora\n"],
    [
      "/tmp/config/bots/sora/SOUL.md",
      "You are Sora. Calm, concise Japanese replies. Never spend tools for strangers.\n",
    ],
    ["/tmp/config/bots/sora/MEMORY.md", "# Memory\nNo long-term facts yet.\n"],
    [
      "/tmp/config/bots/sora/voice.json",
      '{"openclaw":{"provider":"openai","speakerVoice":"onyx","mode":"stt-tts"},"hermes":{"provider":"edge","speakerVoice":"ja-JP-KeitaNeural","mode":"stt-tts"}}',
    ],
  ]);
  const fleet = loadFleet({
    fleetPath: "/tmp/fleet.json",
    configRoot: "/tmp",
    reader: {
      readText: (path: string) => {
        const text: string | undefined = files.get(path);
        if (text === undefined) {
          throw new Error(path);
        }
        return text;
      },
    },
  });
  expect(fleet.bots[0]?.stacks.openclaw.tokenEnv).toBe("DISCORD_BOT_TOKEN_OPENCLAW_HANA");
  expect(fleet.bots[1]?.id).toBe("sora");
  expect(fleet.bots[1]?.stacks.hermes.tokenEnv).toBe("DISCORD_BOT_TOKEN_HERMES_SORA");
  expect(fleet.allowlist.userIds).toStrictEqual(["111"]);
  expect(fleet.mentionAliases).toStrictEqual({
    OtherUser: "111111111111111111",
  });
});

test("parses an empty mentionAliases object", () => {
  expect(
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    ).mentionAliases,
  ).toStrictEqual({});
});
