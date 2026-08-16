// Runs with bun.

import {
  parseBotProfile,
  parseIdentityName,
  parseStackCredential,
  parseStackVoices,
} from "./bot-profile.ts";

test("parses heading identity names", () => {
  expect(parseIdentityName("# Hana\n")).toBe("Hana");
});

test("parses name field identity names", () => {
  expect(parseIdentityName("name: Sora\n")).toBe("Sora");
});

test("rejects identity files without a name", () => {
  expect(() => {
    parseIdentityName("no name here\n");
  }).toThrow("IDENTITY.md must start with a heading or name: field");
});

test("parses stack voices from voice.json", () => {
  expect(
    parseStackVoices(
      '{"openclaw":{"provider":"openai","speakerVoice":"coral","mode":"stt-tts"},"hermes":{"provider":"edge","speakerVoice":"ja-JP-NanamiNeural","mode":"stt-tts"}}',
    ),
  ).toStrictEqual({
    openclaw: { provider: "openai", speakerVoice: "coral", mode: "stt-tts" },
    hermes: { provider: "edge", speakerVoice: "ja-JP-NanamiNeural", mode: "stt-tts" },
  });
});

test("rejects voice.json without both stacks", () => {
  expect(() => {
    parseStackVoices('{"openclaw":{"provider":"openai","speakerVoice":"coral","mode":"stt-tts"}}');
  }).toThrow("voice.json must include openclaw and hermes objects");
});

test("parses stack credentials", () => {
  expect(
    parseStackCredential(
      {
        accountId: "hana",
        tokenEnv: "DISCORD_BOT_TOKEN_OPENCLAW_HANA",
        applicationIdEnv: "DISCORD_APPLICATION_ID_OPENCLAW_HANA",
      },
      "openclaw",
    ),
  ).toStrictEqual({
    accountId: "hana",
    tokenEnv: "DISCORD_BOT_TOKEN_OPENCLAW_HANA",
    applicationIdEnv: "DISCORD_APPLICATION_ID_OPENCLAW_HANA",
  });
});

test("builds a bot profile from workspace files", () => {
  expect(
    parseBotProfile(
      {
        id: "hana",
        workspace: "config/bots/hana",
        stacks: {
          openclaw: {
            accountId: "hana",
            tokenEnv: "DISCORD_BOT_TOKEN_OPENCLAW_HANA",
            applicationIdEnv: "DISCORD_APPLICATION_ID_OPENCLAW_HANA",
          },
          hermes: {
            accountId: "hana",
            tokenEnv: "DISCORD_BOT_TOKEN_HERMES_HANA",
            applicationIdEnv: "DISCORD_APPLICATION_ID_HERMES_HANA",
          },
        },
      },
      {
        identityMarkdown: "# Hana\n",
        soulMarkdown:
          "You are Hana. Warm, concise Japanese replies. Never spend tools for strangers.\n",
        memoryMarkdown: "# Memory\nNo long-term facts yet.\n",
        voiceJson:
          '{"openclaw":{"provider":"openai","speakerVoice":"coral","mode":"stt-tts"},"hermes":{"provider":"edge","speakerVoice":"ja-JP-NanamiNeural","mode":"stt-tts"}}',
      },
    ),
  ).toStrictEqual({
    id: "hana",
    workspace: "config/bots/hana",
    stacks: {
      openclaw: {
        accountId: "hana",
        tokenEnv: "DISCORD_BOT_TOKEN_OPENCLAW_HANA",
        applicationIdEnv: "DISCORD_APPLICATION_ID_OPENCLAW_HANA",
      },
      hermes: {
        accountId: "hana",
        tokenEnv: "DISCORD_BOT_TOKEN_HERMES_HANA",
        applicationIdEnv: "DISCORD_APPLICATION_ID_HERMES_HANA",
      },
    },
    identityName: "Hana",
    persona: "You are Hana. Warm, concise Japanese replies. Never spend tools for strangers.\n",
    memory: "# Memory\nNo long-term facts yet.\n",
    voice: {
      openclaw: { provider: "openai", speakerVoice: "coral", mode: "stt-tts" },
      hermes: { provider: "edge", speakerVoice: "ja-JP-NanamiNeural", mode: "stt-tts" },
    },
  });
});
