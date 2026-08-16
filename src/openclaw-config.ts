// Runs with bun.

import type { BotProfile } from "./bot-profile.ts";
import type { DiscordRoom, LoadedFleet } from "./fleet.ts";
import type { ProcessEnv } from "./ready-state.ts";

interface SecretRef {
  source: string;
  provider: string;
  id: string;
}

interface OpenClawFishVoice {
  apiKey: SecretRef;
  model: string;
  latency: string;
  speakerVoiceId?: string;
}

interface OpenClawTtsProviders {
  "fish-audio": OpenClawFishVoice;
}

interface OpenClawTts {
  provider: string;
  auto: string;
  mode: string;
  providers: OpenClawTtsProviders;
}

interface OpenClawAccountVoice {
  enabled: boolean;
  mode: string;
  tts: OpenClawTts;
  agentSession?: OpenClawVoiceAgentSession;
}

interface OpenClawAccount {
  token: SecretRef;
  applicationId?: string;
  voice: OpenClawAccountVoice;
}

interface OpenClawGuildChannel {
  enabled: boolean;
  requireMention: boolean;
}

interface OpenClawGuild {
  requireMention: boolean;
  users: string[];
  channels?: Record<string, OpenClawGuildChannel>;
}

interface OpenClawVoiceAgentSession {
  mode: string;
  target: string;
}

interface OpenClawDiscordVoice {
  enabled: boolean;
  mode: string;
  captureSilenceGraceMs: number;
  tts: OpenClawTts;
  agentSession?: OpenClawVoiceAgentSession;
}

interface OpenClawDiscordCommands {
  native: boolean;
  nativeSkills: boolean;
}

interface OpenClawDiscordActions {
  reactions: boolean;
  messages: boolean;
  threads: boolean;
  pins: boolean;
  polls: boolean;
  search: boolean;
  memberInfo: boolean;
  roleInfo: boolean;
  channelInfo: boolean;
  channels: boolean;
  voiceStatus: boolean;
  events: boolean;
  stickers: boolean;
  emojiUploads: boolean;
  stickerUploads: boolean;
  permissions: boolean;
  roles: boolean;
  moderation: boolean;
  presence: boolean;
}

interface OpenClawDiscord {
  enabled: boolean;
  groupPolicy: string;
  dmPolicy: string;
  allowFrom: string[];
  historyLimit: number;
  actions: OpenClawDiscordActions;
  commands: OpenClawDiscordCommands;
  accounts: Record<string, OpenClawAccount>;
  guilds: Record<string, OpenClawGuild>;
  voice: OpenClawDiscordVoice;
}

interface OpenClawAgentDefaults {
  model: {
    primary: string;
  };
  sandbox: {
    mode: string;
  };
  thinkingDefault: string;
}

interface OpenClawAgentEntry {
  default?: boolean;
  name: string;
  workspace: string;
  identity: {
    name: string;
  };
  thinkingDefault: string;
  tts: OpenClawTts;
}

interface OpenClawBinding {
  agentId: string;
  match: {
    channel: string;
    accountId: string;
  };
}

interface OpenClawOllamaProvider {
  apiKey: SecretRef;
  baseUrl: string;
}

interface OpenClawModels {
  providers: {
    "ollama-cloud": OpenClawOllamaProvider;
  };
}

interface OpenClawMediaModel {
  provider: string;
  model: string;
  capabilities: string[];
}

interface OpenClawLoopDetection {
  enabled: boolean;
}

interface OpenClawAudioMedia {
  enabled: boolean;
}

interface OpenClawToolsMedia {
  audio: OpenClawAudioMedia;
  models: OpenClawMediaModel[];
}

interface OpenClawTools {
  alsoAllow: string[];
  deny: string[];
  loopDetection: OpenClawLoopDetection;
  media: OpenClawToolsMedia;
}

interface OpenClawGroupChat {
  historyLimit: number;
}

interface OpenClawMessages {
  groupChat: OpenClawGroupChat;
}

interface OpenClawPluginEntry {
  enabled: boolean;
}

interface OpenClawPlugins {
  allow: string[];
  entries: Record<string, OpenClawPluginEntry>;
}

interface OpenClawCommands {
  ownerAllowFrom: string[];
}

interface OpenClawMemory {
  search: {
    enabled: boolean;
  };
}

interface OpenClawConfig {
  gateway: {
    mode: string;
    bind: string;
    auth: {
      mode: string;
    };
  };
  plugins: OpenClawPlugins;
  commands: OpenClawCommands;
  memory: OpenClawMemory;
  models: OpenClawModels;
  messages: OpenClawMessages;
  tools: OpenClawTools;
  tts: OpenClawTts;
  agents: {
    defaults: OpenClawAgentDefaults;
    entries: Record<string, OpenClawAgentEntry>;
  };
  bindings: OpenClawBinding[];
  channels: {
    discord: OpenClawDiscord;
  };
}

interface RenderOpenClawInput {
  fleet: LoadedFleet;
  workspacePrefix: string;
  env: ProcessEnv;
}

interface OpenClawTtsInput {
  bot: BotProfile;
  env: ProcessEnv;
}

interface RenderDiscordAccountInput {
  bot: BotProfile;
  env: ProcessEnv;
  voiceSession?: OpenClawVoiceAgentSession;
}

interface ResolveEnvNameInput {
  env: ProcessEnv;
  names: string[];
}

interface RenderGuildInput {
  guildId: string;
  userIds: string[];
  rooms: DiscordRoom[];
}

const SECRET_SOURCE: string = "env";
const SECRET_PROVIDER: string = "default";
const GATEWAY_MODE: string = "local";
const GATEWAY_BIND: string = "loopback";
const GATEWAY_AUTH_NONE: string = "none";
const DISCORD_CHANNEL: string = "discord";
const GROUP_POLICY: string = "allowlist";
const DM_POLICY: string = "allowlist";
const PRIMARY_MODEL: string = "ollama-cloud/deepseek-v4-flash";
const SANDBOX_OFF: string = "off";
const TTS_AUTO_OFF: string = "off";
const TTS_MODE_ALL: string = "all";
const FISH_PROVIDER: string = "fish-audio";
const FISH_MODEL: string = "s2.1-pro-free";
const FISH_LATENCY: string = "balanced";
const THINKING_OFF: string = "off";
const CAPTURE_SILENCE_GRACE_MS: number = 300;
const DISCORD_HISTORY_LIMIT: number = 50;
const DISCORD_NATIVE_SKILLS: boolean = true;
const GUILD_REQUIRE_MENTION: boolean = true;
const GUILD_CHANNEL_ENABLED: boolean = true;
const WILDCARD_CHANNEL: string = "*";
const VOICE_SESSION_TARGET_MODE: string = "target";
const LOOP_DETECTION_ENABLED: boolean = true;
const ALLOWED_TOOLS: string[] = ["message"];
const DISCORD_ACTION_ENABLED: boolean = true;
const DISCORD_ACTIONS: OpenClawDiscordActions = {
  reactions: DISCORD_ACTION_ENABLED,
  messages: DISCORD_ACTION_ENABLED,
  threads: DISCORD_ACTION_ENABLED,
  pins: DISCORD_ACTION_ENABLED,
  polls: DISCORD_ACTION_ENABLED,
  search: DISCORD_ACTION_ENABLED,
  memberInfo: DISCORD_ACTION_ENABLED,
  roleInfo: DISCORD_ACTION_ENABLED,
  channelInfo: DISCORD_ACTION_ENABLED,
  channels: DISCORD_ACTION_ENABLED,
  voiceStatus: DISCORD_ACTION_ENABLED,
  events: DISCORD_ACTION_ENABLED,
  stickers: DISCORD_ACTION_ENABLED,
  emojiUploads: DISCORD_ACTION_ENABLED,
  stickerUploads: DISCORD_ACTION_ENABLED,
  permissions: DISCORD_ACTION_ENABLED,
  roles: DISCORD_ACTION_ENABLED,
  moderation: DISCORD_ACTION_ENABLED,
  presence: DISCORD_ACTION_ENABLED,
};
const DENIED_TOOLS: string[] = [
  "exec",
  "process",
  "browser",
  "web_search",
  "web_fetch",
  "nodes",
  "cron",
  "gateway",
  "sessions_spawn",
  "apply_patch",
  "edit",
  "write",
  "read",
];
const FISH_KEY_NAMES: string[] = ["FISH_API_KEY", "FISH_AUDIO_API_KEY"];
const OLLAMA_KEY_NAMES: string[] = ["OLLAMA_API_KEY", "OLLAMA_CLOUD_API_KEY"];
const OLLAMA_BASE_URL: string = "https://ollama.com/v1";
const OLLAMA_PROVIDER: string = "ollama";
const DISCORD_PLUGIN: string = "discord";
const GROQ_PROVIDER: string = "groq";
const DISCORD_OWNER_PREFIX: string = "discord:";
const PLUGIN_ALLOW: string[] = [GROQ_PROVIDER, FISH_PROVIDER, DISCORD_PLUGIN, OLLAMA_PROVIDER];
const GROQ_STT_MODEL: string = "whisper-large-v3-turbo";
const AUDIO_CAPABILITY: string = "audio";
const DEFAULT_VOICE: string = "default";

export type { OpenClawAgentEntry, OpenClawConfig, RenderOpenClawInput, SecretRef };

export function hasOpenClawTokens(input: { fleet: LoadedFleet; env: ProcessEnv }): boolean {
  return input.fleet.bots.every((bot: BotProfile) => {
    const value: string | undefined = input.env[bot.stacks.openclaw.tokenEnv];
    return value !== undefined && value.length > 0;
  });
}

export function renderOpenClawConfig(input: RenderOpenClawInput): OpenClawConfig {
  const discordReady: boolean = hasOpenClawTokens({ fleet: input.fleet, env: input.env });
  const tts: OpenClawTts = openClawTts({ bot: firstBot(input.fleet.bots), env: input.env });
  const voiceSession: OpenClawVoiceAgentSession | undefined = voiceAgentSession(
    input.fleet.voiceSessionTarget,
  );
  const accounts: Record<string, OpenClawAccount> = Object.fromEntries(
    discordReady
      ? input.fleet.bots.map((bot: BotProfile) => [
          bot.stacks.openclaw.accountId,
          renderDiscordAccount({ bot, env: input.env, voiceSession }),
        ])
      : [],
  );
  const entries: Record<string, OpenClawAgentEntry> = Object.fromEntries(
    input.fleet.bots.map((bot: BotProfile, index: number) => [
      bot.id,
      {
        name: bot.identityName,
        workspace: `${input.workspacePrefix}/${bot.id}`,
        identity: {
          name: bot.identityName,
        },
        thinkingDefault: THINKING_OFF,
        tts: openClawTts({ bot, env: input.env }),
        ...(index === 0 ? { default: true } : {}),
      },
    ]),
  );
  const bindings: OpenClawBinding[] = input.fleet.bots.map((bot: BotProfile) => ({
    agentId: bot.id,
    match: {
      channel: DISCORD_CHANNEL,
      accountId: bot.stacks.openclaw.accountId,
    },
  }));
  const guilds: Record<string, OpenClawGuild> = Object.fromEntries(
    input.fleet.allowlist.guildIds.map((guildId: string) => [
      guildId,
      renderGuild({
        guildId,
        userIds: input.fleet.allowlist.userIds,
        rooms: input.fleet.rooms,
      }),
    ]),
  );
  return {
    gateway: {
      mode: GATEWAY_MODE,
      bind: GATEWAY_BIND,
      auth: {
        mode: GATEWAY_AUTH_NONE,
      },
    },
    plugins: {
      allow: PLUGIN_ALLOW,
      entries: {
        groq: { enabled: true },
        "fish-audio": { enabled: true },
        discord: { enabled: true },
      },
    },
    commands: {
      ownerAllowFrom: input.fleet.allowlist.userIds.map(
        (userId: string) => `${DISCORD_OWNER_PREFIX}${userId}`,
      ),
    },
    memory: {
      search: {
        enabled: false,
      },
    },
    models: {
      providers: {
        "ollama-cloud": {
          apiKey: secretRef(resolveEnvName({ env: input.env, names: OLLAMA_KEY_NAMES })),
          baseUrl: OLLAMA_BASE_URL,
        },
      },
    },
    messages: {
      groupChat: {
        historyLimit: DISCORD_HISTORY_LIMIT,
      },
    },
    tools: {
      alsoAllow: ALLOWED_TOOLS,
      deny: DENIED_TOOLS,
      loopDetection: {
        enabled: LOOP_DETECTION_ENABLED,
      },
      media: {
        audio: {
          enabled: true,
        },
        models: [
          {
            provider: GROQ_PROVIDER,
            model: GROQ_STT_MODEL,
            capabilities: [AUDIO_CAPABILITY],
          },
        ],
      },
    },
    tts,
    agents: {
      defaults: {
        model: {
          primary: PRIMARY_MODEL,
        },
        sandbox: {
          mode: SANDBOX_OFF,
        },
        thinkingDefault: THINKING_OFF,
      },
      entries,
    },
    bindings,
    channels: {
      discord: {
        enabled: discordReady,
        groupPolicy: GROUP_POLICY,
        dmPolicy: DM_POLICY,
        allowFrom: input.fleet.allowlist.userIds,
        historyLimit: DISCORD_HISTORY_LIMIT,
        actions: DISCORD_ACTIONS,
        commands: {
          native: true,
          nativeSkills: DISCORD_NATIVE_SKILLS,
        },
        accounts,
        guilds,
        voice: {
          enabled: discordReady,
          mode: firstOpenClawVoiceMode(input.fleet.bots),
          captureSilenceGraceMs: CAPTURE_SILENCE_GRACE_MS,
          tts,
          ...(voiceSession === undefined ? {} : { agentSession: voiceSession }),
        },
      },
    },
  };
}

function openClawTts(input: OpenClawTtsInput): OpenClawTts {
  const speakerVoice: string = input.bot.voice.openclaw.speakerVoice;
  return {
    provider: FISH_PROVIDER,
    auto: TTS_AUTO_OFF,
    mode: TTS_MODE_ALL,
    providers: {
      "fish-audio": {
        apiKey: secretRef(resolveEnvName({ env: input.env, names: FISH_KEY_NAMES })),
        model: FISH_MODEL,
        latency: FISH_LATENCY,
        ...(speakerVoice.length === 0 || speakerVoice === DEFAULT_VOICE
          ? {}
          : { speakerVoiceId: speakerVoice }),
      },
    },
  };
}

function renderDiscordAccount(input: RenderDiscordAccountInput): OpenClawAccount {
  const applicationId: string | undefined = input.env[input.bot.stacks.openclaw.applicationIdEnv];
  return {
    token: {
      source: SECRET_SOURCE,
      provider: SECRET_PROVIDER,
      id: input.bot.stacks.openclaw.tokenEnv,
    },
    ...(applicationId === undefined || applicationId.length === 0 ? {} : { applicationId }),
    voice: {
      enabled: true,
      mode: input.bot.voice.openclaw.mode,
      tts: openClawTts(input),
      ...(input.voiceSession === undefined ? {} : { agentSession: input.voiceSession }),
    },
  };
}

function secretRef(id: string): SecretRef {
  return {
    source: SECRET_SOURCE,
    provider: SECRET_PROVIDER,
    id,
  };
}

function resolveEnvName(input: ResolveEnvNameInput): string {
  const found: string | undefined = input.names.find((name: string) => {
    const value: string | undefined = input.env[name];
    return value !== undefined && value.length > 0;
  });
  if (found !== undefined) {
    return found;
  }
  const first: string | undefined = input.names[0];
  if (first === undefined) {
    throw new Error("env name list is empty");
  }
  return first;
}

function firstBot(bots: BotProfile[]): BotProfile {
  const first: BotProfile | undefined = bots[0];
  if (first === undefined) {
    throw new Error("Cannot render OpenClaw config without bot identities");
  }
  return first;
}

function firstOpenClawVoiceMode(bots: BotProfile[]): string {
  return firstBot(bots).voice.openclaw.mode;
}

function renderGuild(input: RenderGuildInput): OpenClawGuild {
  const rooms: DiscordRoom[] = input.rooms.filter(
    (room: DiscordRoom) => room.guildId === input.guildId,
  );
  return {
    requireMention: GUILD_REQUIRE_MENTION,
    users: input.userIds,
    ...(rooms.length === 0 ? {} : { channels: renderGuildChannels(rooms) }),
  };
}

function renderGuildChannels(rooms: DiscordRoom[]): Record<string, OpenClawGuildChannel> {
  return {
    ...Object.fromEntries(
      rooms.map((room: DiscordRoom) => [
        room.channelId,
        {
          enabled: GUILD_CHANNEL_ENABLED,
          requireMention: room.requireMention,
        },
      ]),
    ),
    [WILDCARD_CHANNEL]: {
      enabled: GUILD_CHANNEL_ENABLED,
      requireMention: GUILD_REQUIRE_MENTION,
    },
  };
}

function voiceAgentSession(target: string | undefined): OpenClawVoiceAgentSession | undefined {
  return target === undefined
    ? undefined
    : {
        mode: VOICE_SESSION_TARGET_MODE,
        target,
      };
}
