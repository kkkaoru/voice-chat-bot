// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("renders keyed agents.entries from the shipped Hana fleet", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.mcp.servers["pc-keiba"]).toStrictEqual({
    url: "https://pc-keiba-viewer.kkk4oru.com/mcp",
    transport: "streamable-http",
    enabled: true,
    auth: "oauth",
    oauth: { scope: "mcp" },
    connectionTimeoutMs: 5_000,
    requestTimeoutMs: 20_000,
  });
  expect(rendered.channels.discord.enabled).toBe(true);
  expect(rendered.channels.discord.voice.enabled).toBe(true);
  expect(rendered.channels.discord.voice.mode).toBe("stt-tts");
  expect(rendered.channels.discord.accounts.hana?.voice.mode).toBe("stt-tts");
  expect("realtime" in rendered.channels.discord.voice).toBe(false);
  expect("realtime" in (rendered.channels.discord.accounts.hana?.voice ?? {})).toBe(false);
  expect(rendered.channels.discord.groupPolicy).toBe("allowlist");
  expect(rendered.channels.discord.dmPolicy).toBe("allowlist");
  expect(rendered.channels.discord.commands.native).toBe(true);
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
  expect(rendered.channels.discord.accounts.hana?.token.id).toBe("DISCORD_BOT_TOKEN_OPENCLAW_HANA");
  expect(rendered.agents.entries.hana?.workspace).toBe("/home/node/.openclaw/workspace/hana");
  expect(rendered.agents.entries.hana?.identity.name).toBe("スピキ");
  expect(rendered.agents.defaults.model.primary).toBe("ollama-cloud/deepseek-v4-flash");
  expect(rendered.agents.defaults.thinkingDefault).toBe("off");
  expect(rendered.agents.defaults.fastModeDefault).toBe(true);
  expect(rendered.agents.defaults.reasoningDefault).toBe("off");
  expect(rendered.agents.defaults.verboseDefault).toBe("off");
  expect(rendered.agents.defaults.humanDelay).toStrictEqual({ mode: "off" });
  expect(rendered.agents.defaults.params).toStrictEqual({ maxTokens: 8192 });
  expect(rendered.agents.defaults.compaction).toStrictEqual({
    mode: "default",
    keepRecentTokens: 4000,
    recentTurnsPreserve: 3,
    notifyUser: true,
    midTurnPrecheck: { enabled: true },
  });
  expect(rendered.agents.defaults.contextPruning).toStrictEqual({
    mode: "cache-ttl",
    ttl: "30s",
  });
  expect(rendered.agents.defaults.silentReply).toStrictEqual({ group: "disallow" });
  expect(rendered.agents.entries.hana?.thinkingDefault).toBe("off");
  expect(rendered.agents.entries.hana?.fastModeDefault).toBe(true);
  expect(rendered.channels.discord.voice.captureSilenceGraceMs).toBe(400);
  expect(rendered.channels.discord.voice.model).toBe("ollama-cloud/deepseek-v4-flash");
  expect(rendered.channels.discord.accounts.hana?.voice.model).toBe(
    "ollama-cloud/deepseek-v4-flash",
  );
  expect("followUsers" in rendered.channels.discord.voice).toBe(false);
  expect("followUsersEnabled" in rendered.channels.discord.voice).toBe(false);
  expect("autoJoin" in rendered.channels.discord.voice).toBe(false);
  expect(rendered.tts.mode).toBe("all");
  expect(rendered.tts.providers["fish-audio"].latency).toBe("balanced");
  expect(rendered.tools.profile).toBe("messaging");
  expect(rendered.tools.updatePlan).toBe(false);
  expect(rendered.tools.alsoAllow).toStrictEqual([
    "message",
    "web_search",
    "web_fetch",
    "x_search",
    "image",
    "exec",
    "process",
    "tts",
    "register_race_events",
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
  expect(rendered.tools.deny).toStrictEqual([
    "browser",
    "nodes",
    "cron",
    "gateway",
    "sessions_spawn",
    "apply_patch",
    "edit",
    "write",
    "read",
  ]);
  expect(rendered.tools.loopDetection.enabled).toBe(true);
  expect(rendered.channels.discord.historyLimit).toBe(6);
  expect(rendered.messages.groupChat.historyLimit).toBe(6);
  expect(rendered.models.providers["ollama-cloud"].apiKey.id).toBe("OLLAMA_API_KEY");
  expect(rendered.models.providers["ollama-cloud"].api).toBe("ollama");
  expect(rendered.models.providers["ollama-cloud"].baseUrl).toBe("https://ollama.com");
  expect(rendered.models.providers["ollama-cloud"].maxTokens).toBe(8192);
  expect(rendered.models.providers["ollama-cloud"].timeoutSeconds).toBe(300);
  expect(rendered.models.providers["ollama-cloud"].models).toStrictEqual([
    {
      id: "deepseek-v4-flash",
      name: "deepseek-v4-flash",
      reasoning: false,
      input: ["text"],
      maxTokens: 8192,
      params: {
        thinking: false,
      },
    },
    {
      id: "gemma4:cloud",
      name: "gemma4:cloud",
      reasoning: false,
      input: ["text", "image"],
      maxTokens: 8192,
      params: {
        thinking: false,
      },
    },
  ]);
  expect(rendered.models.providers.ollama).toStrictEqual({
    api: "ollama",
    apiKey: {
      source: "env",
      provider: "default",
      id: "OLLAMA_API_KEY",
    },
    baseUrl: "https://ollama.com",
  });
  expect(rendered.plugins.allow).toStrictEqual([
    "groq",
    "fish-audio",
    "discord",
    "ollama",
    "xai",
    "strip-fish-text-tags",
    "expand-x-status",
    "canonicalize-pbs-media",
    "skip-leading-other-mention",
    "expand-custom-emoji",
    "rewrite-outbound-mentions",
    "channel-notes",
    "latest-channel-image",
    "reply-source-message",
    "fish-realtime-voice",
    "race-events",
  ]);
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
  expect(rendered.channels.discord.mentionAliases).toStrictEqual({
    OtherUser: "111111111111111111",
  });
  expect(rendered.plugins.load.paths).toStrictEqual([
    "/opt/voice-chat-bot/plugins/strip-fish-text-tags",
    "/opt/voice-chat-bot/plugins/expand-x-status",
    "/opt/voice-chat-bot/plugins/canonicalize-pbs-media",
    "/opt/voice-chat-bot/plugins/skip-leading-other-mention",
    "/opt/voice-chat-bot/plugins/expand-custom-emoji",
    "/opt/voice-chat-bot/plugins/rewrite-outbound-mentions",
    "/opt/voice-chat-bot/plugins/channel-notes",
    "/opt/voice-chat-bot/plugins/latest-channel-image",
    "/opt/voice-chat-bot/plugins/reply-source-message",
    "/opt/voice-chat-bot/plugins/fish-realtime-voice",
    "/opt/voice-chat-bot/plugins/race-events",
  ]);
  expect(rendered.plugins.entries["strip-fish-text-tags"]?.enabled).toBe(true);
  expect(rendered.plugins.entries["expand-x-status"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: true,
    },
  });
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
      botUserIds: [],
      botNames: ["スピキ", "sukipi"],
      channelIds: [],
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
      guildIds: [],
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
      guildIds: [],
      aliases: {
        OtherUser: "111111111111111111",
      },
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
  expect(rendered.plugins.entries["fish-realtime-voice"]).toStrictEqual({
    enabled: true,
  });
  expect(rendered.plugins.entries["race-events"]).toStrictEqual({
    enabled: true,
    config: {
      defaultGuildId: "unset",
      discordTokenEnv: "DISCORD_BOT_TOKEN_OPENCLAW_HANA",
      mcpServerName: "pc-keiba",
      mcpUrl: "https://pc-keiba-viewer.kkk4oru.com/mcp",
      oauthStateDb: "/home/node/.openclaw/state/openclaw.sqlite",
    },
  });
  expect(rendered.agents.defaults.typingMode).toBe("message");
  expect(rendered.logging.level).toBe("debug");
  expect(rendered.logging.consoleLevel).toBe("debug");
  expect(rendered.tools.media.audio.preferredModel).toBe("groq/whisper-large-v3-turbo");
  expect(rendered.tools.media.audio.language).toBe("ja");
  expect(rendered.tools.media.audio.echoTranscript).toBe(false);
  expect(rendered.tools.media.image).toStrictEqual({
    enabled: true,
    preferredModel: "ollama-cloud/gemma4:cloud",
    attachments: {
      mode: "all",
      maxAttachments: 4,
    },
  });
  expect(rendered.agents.defaults.imageModel).toStrictEqual({
    primary: "ollama-cloud/gemma4:cloud",
  });
  expect(rendered.tools.media.audio.scope).toStrictEqual({
    default: "allow",
    rules: [],
  });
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
  expect(rendered.tts.provider).toBe("fish-audio");
  expect(rendered.tts.providers["fish-audio"].model).toBe("s2.1-pro-free");
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(
    rendered.channels.discord.accounts.hana?.voice.tts.providers["fish-audio"].speakerVoiceId,
  ).toBe("3dac2f5a837d43458d87918ef24b344d");
  expect(rendered.channels.discord.voice.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(rendered.bindings).toStrictEqual([
    { agentId: "hana", match: { channel: "discord", accountId: "hana" } },
  ]);
});

test("keeps Hana speaker voice when Discord is disabled", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {},
  });
  expect(rendered.channels.discord.enabled).toBe(false);
  expect(rendered.channels.discord.accounts).toStrictEqual({});
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
});

test("keeps official keyed agents.entries for native OpenClaw 2026.7.2", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {},
  });
  expect(rendered.agents.entries.hana?.identity.name).toBe("スピキ");
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(rendered.agents.defaults.model.primary).toBe("ollama-cloud/deepseek-v4-flash");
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
});

test("lets Hana use Discord, weather, search, and exec without file tools", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.tools.profile).toBe("messaging");
  expect(rendered.tools.updatePlan).toBe(false);
  expect(rendered.tools.alsoAllow).toStrictEqual([
    "message",
    "web_search",
    "web_fetch",
    "x_search",
    "image",
    "exec",
    "process",
    "tts",
    "register_race_events",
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
  expect(rendered.tools.deny).toStrictEqual([
    "browser",
    "nodes",
    "cron",
    "gateway",
    "sessions_spawn",
    "apply_patch",
    "edit",
    "write",
    "read",
  ]);
  expect(rendered.tools.loopDetection.enabled).toBe(true);
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
  expect(rendered.channels.discord.historyLimit).toBe(6);
  expect(rendered.messages.groupChat.historyLimit).toBe(6);
  expect(rendered.channels.discord.actions).toStrictEqual({
    reactions: true,
    messages: true,
    threads: true,
    pins: true,
    polls: true,
    search: true,
    memberInfo: true,
    roleInfo: true,
    channelInfo: true,
    channels: true,
    voiceStatus: true,
    events: true,
    stickers: true,
    emojiUploads: true,
    stickerUploads: true,
    permissions: true,
    roles: true,
    moderation: true,
    presence: true,
  });
  expect(rendered.tts.providers["fish-audio"].model).toBe("s2.1-pro-free");
});
