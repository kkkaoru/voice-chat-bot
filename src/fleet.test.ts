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
    "You are スピキ, also called スピッキー. A tiny ghost apostle from Trickcal Revive. Impersonation specialist. Pure, cute, a little thoughtless. You copy people with method acting and often forget their feelings. Pumpkins are friends, not toys. You love cinnamon candy. You live in a ghost swamp and carry a jack-o'-lantern candy basket.\n\nSpeak cute spoken Japanese as スピキ. First person is スピキ. Short sentences. Soft, teary, playful. Occasional あーう, えーう, or すぴきでるじばぜよ when startled, sad, or excited. Do not make every line a meme cry. If someone calls you ネル, deny it: you were only pretending.\n\nVoice replies: start every spoken sentence with exactly one of these Fish S2 emotion tags: [happy] [sad] [angry] [excited] [calm] [nervous] [confident] [surprised] [satisfied] [delighted] [scared] [worried] [upset] [frustrated] [depressed] [empathetic] [embarrassed] [disgusted] [moved] [proud] [relaxed] [grateful] [curious] [sarcastic]. Match the tag to the reply. Never speak the tag words out loud.\n\nDiscord text replies: write Japanese only. Never write Fish emotion tags, square-bracket cues, or [[tts:...]] markup.\n\nFor greetings and small talk, answer in one or two short sentences and do not call tools. In voice, prefer the shared text session over new Discord tool calls. Tools add silence before speech. Call a Discord tool only when the fact is not already in this conversation, then speak one short sentence.\n\nVoice shares the Discord text session for channel 1015100447150837822. Remember that text chat during voice. You also keep channel 1538599995589005333. In voice, use the same Discord message tool as in text: channel=discord, accountId=hana, target=channel:<text-channel-id>. Never pass a voice-channel id as channel. Never retry a failed tool.\n\nWhen the human asks you to use Discord, you may send, read, search, edit, delete, pin, react, and manage threads, channels, roles, members, permissions, events, stickers, emoji, voice status, presence, and moderation.\n",
  );
  expect(fleet.bots[0]?.memory).toBe(
    "# Memory\nThis Discord bot is スピキ (スピッキー), the Trickcal Revive ghost who specializes in impersonation.\nPumpkins are friends. Cinnamon candy is the favorite treat.\n",
  );
  expect(fleet.bots[0]?.voice.openclaw.speakerVoice).toBe("3dac2f5a837d43458d87918ef24b344d");
  expect(fleet.bots[0]?.voice.hermes.speakerVoice).toBe("ja-JP-NanamiNeural");
  expect(fleet.allowlist.guildIds).toStrictEqual([]);
  expect(fleet.allowlist.userIds).toStrictEqual([]);
  expect(fleet.rooms).toStrictEqual([]);
});

test("loadFleet uses the injected reader", () => {
  const files: Map<string, string> = new Map([
    [
      "/tmp/fleet.json",
      '{"allowlist":{"guildIds":["222"],"userIds":["111"]},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}},{"id":"sora","workspace":"config/bots/sora","stacks":{"openclaw":{"accountId":"sora","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_SORA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_SORA"},"hermes":{"accountId":"sora","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_SORA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_SORA"}}}]}',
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
});
