// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("renders allowlisted guilds into OpenClaw config", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withGuilds: LoadedFleet = {
    allowlist: { guildIds: ["222"], userIds: ["111"] },
    rooms: [],
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withGuilds,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.channels.discord.allowFrom).toStrictEqual(["111"]);
  expect(rendered.channels.discord.guilds["222"]?.requireMention).toBe(true);
  expect(rendered.channels.discord.guilds["222"]?.users).toStrictEqual(["*"]);
  expect(rendered.commands.ownerAllowFrom).toStrictEqual(["discord:111"]);
  expect("followUsers" in rendered.channels.discord.voice).toBe(false);
  expect("followUsersEnabled" in rendered.channels.discord.voice).toBe(false);
  expect("autoJoin" in rendered.channels.discord.voice).toBe(false);
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
});

test("renders Discord room mention rules and voice.agentSession", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withRooms: LoadedFleet = {
    allowlist: { guildIds: ["1015100446660100199"], userIds: ["397451338176266240"] },
    rooms: [
      {
        guildId: "1015100446660100199",
        channelId: "1538599995589005333",
        requireMention: false,
      },
      {
        guildId: "1015100446660100199",
        channelId: "1015100447150837822",
        requireMention: true,
      },
    ],
    voiceSessionTarget: "channel:1015100447150837822",
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withRooms,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
      DISCORD_APPLICATION_ID_OPENCLAW_HANA: "1488072353828180008",
    },
  });
  expect(rendered.channels.discord.guilds["1015100446660100199"]?.channels).toStrictEqual({
    "1538599995589005333": { enabled: true, requireMention: false },
    "1015100447150837822": { enabled: true, requireMention: true },
    "*": { enabled: true, requireMention: true },
  });
  expect(rendered.channels.discord.voice.agentSession).toStrictEqual({
    mode: "target",
    target: "channel:1015100447150837822",
  });
  expect(rendered.channels.discord.accounts.hana?.voice.agentSession).toStrictEqual({
    mode: "target",
    target: "channel:1015100447150837822",
  });
  expect(rendered.channels.discord.guilds["1015100446660100199"]?.users).toStrictEqual(["*"]);
  expect("followUsers" in rendered.channels.discord.voice).toBe(false);
  expect("followUsersEnabled" in rendered.channels.discord.voice).toBe(false);
  expect("autoJoin" in rendered.channels.discord.voice).toBe(false);
  expect(rendered.agents.defaults.thinkingDefault).toBe("off");
  expect(rendered.agents.defaults.fastModeDefault).toBe(true);
  expect(rendered.agents.defaults.params).toStrictEqual({ maxTokens: 8192 });
  expect(rendered.agents.defaults.silentReply).toStrictEqual({ group: "disallow" });
  expect(rendered.tools.profile).toBe("messaging");
  expect(rendered.tools.updatePlan).toBe(false);
  expect(rendered.tts.mode).toBe("all");
  expect(rendered.tts.providers["fish-audio"].latency).toBe("balanced");
  expect(rendered.channels.discord.voice.captureSilenceGraceMs).toBe(400);
  expect(rendered.channels.discord.voice.mode).toBe("stt-tts");
  expect(rendered.channels.discord.voice.model).toBe("ollama-cloud/deepseek-v4-flash");
  expect("realtime" in rendered.channels.discord.voice).toBe(false);
  expect(rendered.plugins.entries["fish-realtime-voice"]).toStrictEqual({
    enabled: true,
  });
  expect(rendered.models.providers["ollama-cloud"].timeoutSeconds).toBe(300);
  expect(rendered.tools.loopDetection.enabled).toBe(true);
  expect(rendered.tools.alsoAllow).toStrictEqual([
    "message",
    "web_search",
    "web_fetch",
    "x_search",
    "image",
    "exec",
    "process",
    "tts",
  ]);
  expect("allow" in rendered.tools).toBe(false);
  expect(rendered.tools.web).toStrictEqual({
    search: {
      enabled: true,
      provider: "ollama",
    },
    fetch: {
      enabled: true,
    },
  });
  expect(rendered.plugins.entries.ollama).toStrictEqual({
    enabled: true,
  });
  expect(rendered.plugins.entries.xai).toStrictEqual({
    enabled: true,
    config: {
      xSearch: {
        enabled: true,
      },
    },
  });
  expect("mentionAliases" in rendered.channels.discord).toBe(false);
  expect(rendered.models.providers["ollama-cloud"].api).toBe("ollama");
  expect(rendered.models.providers["ollama-cloud"].baseUrl).toBe("https://ollama.com");
  expect(rendered.models.providers.ollama).toStrictEqual({
    api: "ollama",
    apiKey: {
      source: "env",
      provider: "default",
      id: "OLLAMA_API_KEY",
    },
    baseUrl: "https://ollama.com",
  });
  expect(rendered.logging.level).toBe("debug");
  expect(rendered.logging.consoleLevel).toBe("debug");
  expect(rendered.tools.media.audio.preferredModel).toBe("groq/whisper-large-v3-turbo");
  expect(rendered.tools.media.audio.scope.default).toBe("allow");
  expect(rendered.tools.media.models).toStrictEqual([
    {
      provider: "groq",
      model: "whisper-large-v3-turbo",
      capabilities: ["audio"],
      language: "ja",
    },
    {
      type: "cli",
      command: "/usr/local/bin/bun",
      args: ["/opt/voice-chat-bot/src/speech-gated-stt.ts", "{{AttachmentPath}}"],
      capabilities: ["audio"],
      language: "ja",
      timeoutSeconds: 20,
    },
    {
      provider: "ollama-cloud",
      model: "gemma4:cloud",
      capabilities: ["image"],
    },
  ]);
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
  expect(rendered.plugins.entries["canonicalize-pbs-media"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
  });
  expect(rendered.plugins.entries["skip-leading-other-mention"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
    config: {
      botUserIds: ["1488072353828180008"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["1538599995589005333"],
    },
  });
  expect(rendered.plugins.entries["expand-custom-emoji"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: true,
    },
    config: {
      cachePath: "/home/openclaw/.openclaw/custom-emoji-cache.json",
      guildIds: ["1015100446660100199"],
    },
  });
  expect(rendered.plugins.entries["rewrite-outbound-mentions"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
    config: {
      cachePath: "/home/openclaw/.openclaw/outbound-mention-cache.json",
      guildIds: ["1015100446660100199"],
      aliases: {},
    },
  });
  expect(rendered.plugins.entries["channel-notes"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: true,
    },
    config: {
      notesPath: "/home/node/.openclaw/workspace/hana/memory/channel-notes.json",
    },
  });
  expect(rendered.plugins.entries["latest-channel-image"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: true,
      timeouts: {
        before_prompt_build: 90_000,
      },
    },
    config: {
      cachePath: "/home/openclaw/.openclaw/image-description-cache.json",
    },
  });
  expect(rendered.plugins.entries["reply-source-message"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: true,
      timeouts: {
        before_prompt_build: 30_000,
      },
    },
  });
  expect(rendered.agents.defaults.typingMode).toBe("message");
});

test("renders Discord mentionAliases onto channels.discord", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withAliases: LoadedFleet = {
    allowlist: { guildIds: ["222"], userIds: ["111"] },
    rooms: [],
    mentionAliases: { OtherUser: "111111111111111111" },
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withAliases,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.channels.discord.mentionAliases).toStrictEqual({
    OtherUser: "111111111111111111",
  });
  expect(rendered.plugins.entries["rewrite-outbound-mentions"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
    config: {
      cachePath: "/home/openclaw/.openclaw/outbound-mention-cache.json",
      guildIds: ["222"],
      aliases: {
        OtherUser: "111111111111111111",
      },
    },
  });
});

test("omits mentionAliases when the fleet map is empty", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withEmptyAliases: LoadedFleet = {
    allowlist: { guildIds: ["222"], userIds: ["111"] },
    rooms: [],
    mentionAliases: {},
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withEmptyAliases,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect("mentionAliases" in rendered.channels.discord).toBe(false);
});
