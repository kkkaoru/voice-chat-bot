// Runs with bun.

import type { BotProfile } from "./bot-profile.ts";
import type { DiscordRoom, LoadedFleet, MentionAliases } from "./fleet.ts";
import type { ProcessEnv } from "./ready-state.ts";
import type { VoiceTurnBudget } from "./voice-turn-budget.ts";
import { voiceTurnBudget } from "./voice-turn-budget.ts";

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

interface OpenClawVoiceAgentSession {
  mode: string;
  target: string;
}

interface OpenClawAccountVoice {
  enabled: boolean;
  mode: string;
  model: string;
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

interface OpenClawDiscordVoice {
  enabled: boolean;
  mode: string;
  model: string;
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
  mentionAliases?: MentionAliases;
}

interface OpenClawAgentParams {
  maxTokens: number;
}

interface OpenClawHumanDelay {
  mode: string;
}

interface OpenClawImageModel {
  primary: string;
}

interface OpenClawSilentReply {
  group: string;
}

interface OpenClawAgentDefaults {
  model: {
    primary: string;
  };
  imageModel: OpenClawImageModel;
  sandbox: {
    mode: string;
  };
  typingMode: string;
  thinkingDefault: string;
  fastModeDefault: boolean;
  reasoningDefault: string;
  verboseDefault: string;
  humanDelay: OpenClawHumanDelay;
  params: OpenClawAgentParams;
  compaction: OpenClawCompaction;
  contextPruning: OpenClawContextPruning;
  silentReply: OpenClawSilentReply;
}

interface OpenClawAgentEntry {
  default?: boolean;
  name: string;
  workspace: string;
  identity: {
    name: string;
  };
  thinkingDefault: string;
  fastModeDefault: boolean;
  tts: OpenClawTts;
}

interface OpenClawBinding {
  agentId: string;
  match: {
    channel: string;
    accountId: string;
  };
}

interface OpenClawOllamaModelParams {
  thinking: boolean;
}

interface OpenClawOllamaModel {
  id: string;
  name: string;
  reasoning: boolean;
  input: string[];
  maxTokens: number;
  params: OpenClawOllamaModelParams;
}

interface OpenClawOllamaProvider {
  api: string;
  apiKey: SecretRef;
  baseUrl: string;
  maxTokens: number;
  timeoutSeconds: number;
  models: OpenClawOllamaModel[];
}

interface OpenClawOllamaSearchProvider {
  api: string;
  apiKey: SecretRef;
  baseUrl: string;
}

interface OpenClawModels {
  providers: {
    "ollama-cloud": OpenClawOllamaProvider;
    ollama: OpenClawOllamaSearchProvider;
  };
}

interface OpenClawCliMediaModel {
  type: string;
  command: string;
  args: string[];
  capabilities: string[];
  language: string;
  timeoutSeconds: number;
}

interface OpenClawProviderMediaModel {
  provider: string;
  model: string;
  capabilities: string[];
  language: string;
}

interface OpenClawImageProviderMediaModel {
  provider: string;
  model: string;
  capabilities: string[];
}

type OpenClawMediaModel =
  | OpenClawCliMediaModel
  | OpenClawProviderMediaModel
  | OpenClawImageProviderMediaModel;

interface OpenClawLogging {
  level: string;
  consoleLevel: string;
}

interface OpenClawAudioScopeMatch {
  channel: string;
}

interface OpenClawAudioScopeRule {
  action: string;
  match: OpenClawAudioScopeMatch;
}

interface OpenClawAudioScope {
  default: string;
  rules: OpenClawAudioScopeRule[];
}

interface OpenClawMidTurnPrecheck {
  enabled: boolean;
}

interface OpenClawCompaction {
  mode: string;
  keepRecentTokens: number;
  recentTurnsPreserve: number;
  notifyUser: boolean;
  midTurnPrecheck: OpenClawMidTurnPrecheck;
}

interface OpenClawContextPruning {
  mode: string;
  ttl: string;
}

interface OpenClawLoopDetection {
  enabled: boolean;
}

interface OpenClawAudioMedia {
  enabled: boolean;
  preferredModel: string;
  language: string;
  echoTranscript: boolean;
  scope: OpenClawAudioScope;
}

interface OpenClawMediaAttachments {
  mode: string;
  maxAttachments: number;
}

interface OpenClawImageMedia {
  enabled: boolean;
  preferredModel: string;
  attachments: OpenClawMediaAttachments;
}

interface OpenClawToolsMedia {
  audio: OpenClawAudioMedia;
  image: OpenClawImageMedia;
  models: OpenClawMediaModel[];
}

interface OpenClawWebSearch {
  enabled: boolean;
  provider: string;
}

interface OpenClawWebFetch {
  enabled: boolean;
}

interface OpenClawWebTools {
  search: OpenClawWebSearch;
  fetch: OpenClawWebFetch;
}

interface OpenClawTools {
  profile: string;
  alsoAllow: string[];
  deny: string[];
  updatePlan: boolean;
  web: OpenClawWebTools;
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

interface OpenClawPluginHookPolicy {
  allowConversationAccess: boolean;
  allowPromptInjection: boolean;
}

interface OpenClawPromptPluginEntry {
  enabled: boolean;
  hooks: OpenClawPluginHookPolicy;
}

interface OpenClawMentionGateConfig {
  botUserIds: string[];
  botNames: string[];
  channelIds: string[];
}

interface OpenClawMentionGatePluginEntry {
  enabled: boolean;
  hooks: OpenClawPluginHookPolicy;
  config: OpenClawMentionGateConfig;
}

interface OpenClawCustomEmojiConfig {
  cachePath: string;
  guildIds: string[];
}

interface OpenClawCustomEmojiPluginEntry {
  enabled: boolean;
  hooks: OpenClawPluginHookPolicy;
  config: OpenClawCustomEmojiConfig;
}

interface OpenClawOutboundMentionsConfig {
  cachePath: string;
  guildIds: string[];
  aliases: MentionAliases;
}

interface OpenClawOutboundMentionsPluginEntry {
  enabled: boolean;
  hooks: OpenClawPluginHookPolicy;
  config: OpenClawOutboundMentionsConfig;
}

interface OpenClawChannelNotesConfig {
  notesPath: string;
}

interface OpenClawChannelNotesPluginEntry {
  enabled: boolean;
  hooks: OpenClawPluginHookPolicy;
  config: OpenClawChannelNotesConfig;
}

interface OpenClawLatestImageConfig {
  cachePath: string;
}

interface OpenClawLatestImageHookPolicy {
  allowConversationAccess: boolean;
  allowPromptInjection: boolean;
  timeouts: {
    before_prompt_build: number;
  };
}

interface OpenClawLatestImagePluginEntry {
  enabled: boolean;
  hooks: OpenClawLatestImageHookPolicy;
  config: OpenClawLatestImageConfig;
}

interface OpenClawReplySourceHookPolicy {
  allowConversationAccess: boolean;
  allowPromptInjection: boolean;
  timeouts: {
    before_prompt_build: number;
  };
}

interface OpenClawReplySourcePluginEntry {
  enabled: boolean;
  hooks: OpenClawReplySourceHookPolicy;
}

interface OpenClawXaiSearchConfig {
  enabled: boolean;
}

interface OpenClawXaiWebSearchConfig {
  apiKey: SecretRef;
}

interface OpenClawXaiPluginConfig {
  xSearch: OpenClawXaiSearchConfig;
  webSearch?: OpenClawXaiWebSearchConfig;
}

interface OpenClawXaiPluginEntry {
  enabled: boolean;
  config: OpenClawXaiPluginConfig;
}

interface OpenClawRaceEventsPluginConfig {
  defaultGuildId: string;
  discordTokenEnv: string;
  mcpServerName: string;
  mcpUrl: string;
  oauthStateDb: string;
}

interface OpenClawRaceEventsPluginEntry {
  enabled: boolean;
  config: OpenClawRaceEventsPluginConfig;
}

interface OpenClawPluginEntries {
  groq: OpenClawPluginEntry;
  "fish-audio": OpenClawPluginEntry;
  discord: OpenClawPluginEntry;
  ollama: OpenClawPluginEntry;
  xai: OpenClawXaiPluginEntry;
  "strip-fish-text-tags": OpenClawPluginEntry;
  "expand-x-status": OpenClawPromptPluginEntry;
  "canonicalize-pbs-media": OpenClawPromptPluginEntry;
  "skip-leading-other-mention": OpenClawMentionGatePluginEntry;
  "expand-custom-emoji": OpenClawCustomEmojiPluginEntry;
  "rewrite-outbound-mentions": OpenClawOutboundMentionsPluginEntry;
  "channel-notes": OpenClawChannelNotesPluginEntry;
  "latest-channel-image": OpenClawLatestImagePluginEntry;
  "reply-source-message": OpenClawReplySourcePluginEntry;
  "fish-realtime-voice": OpenClawPluginEntry;
  "race-events": OpenClawRaceEventsPluginEntry;
}

interface OpenClawPluginsLoad {
  paths: string[];
}

interface OpenClawPlugins {
  allow: string[];
  load: OpenClawPluginsLoad;
  entries: OpenClawPluginEntries;
}

interface OpenClawCommands {
  ownerAllowFrom: string[];
}

interface OpenClawMemory {
  search: {
    enabled: boolean;
  };
}

interface OpenClawMcpOauth {
  scope: string;
}

interface OpenClawMcpServer {
  url: string;
  transport: string;
  enabled: boolean;
  auth: string;
  oauth: OpenClawMcpOauth;
  connectionTimeoutMs: number;
  requestTimeoutMs: number;
}

interface OpenClawMcp {
  servers: Record<string, OpenClawMcpServer>;
}

interface OpenClawConfig {
  gateway: {
    mode: string;
    bind: string;
    auth: {
      mode: string;
    };
  };
  logging: OpenClawLogging;
  mcp: OpenClawMcp;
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
  rooms: DiscordRoom[];
}

const SECRET_SOURCE: string = "env";
const SECRET_PROVIDER: string = "default";
const GATEWAY_MODE: string = "local";
const GATEWAY_BIND: string = "loopback";
const GATEWAY_AUTH_NONE: string = "none";
const PC_KEIBA_MCP_SERVER: string = "pc-keiba";
export const PC_KEIBA_MCP_URL: string = "https://pc-keiba-viewer.kkk4oru.com/mcp";
const MCP_TRANSPORT_STREAMABLE_HTTP: string = "streamable-http";
const MCP_AUTH_OAUTH: string = "oauth";
const PC_KEIBA_MCP_SCOPE: string = "mcp";
const MCP_CONNECTION_TIMEOUT_MS: number = 5_000;
const MCP_REQUEST_TIMEOUT_MS: number = 20_000;
const DISCORD_CHANNEL: string = "discord";
const GROUP_POLICY: string = "allowlist";
const DM_POLICY: string = "allowlist";
const OLLAMA_CLOUD_PROVIDER: string = "ollama-cloud";
const PRIMARY_MODEL: string = "ollama-cloud/deepseek-v4-flash";
const SANDBOX_OFF: string = "off";
const TTS_AUTO_OFF: string = "off";
const TTS_MODE_ALL: string = "all";
const FISH_PROVIDER: string = "fish-audio";
const FISH_MODEL: string = "s2.1-pro-free";
const FISH_LATENCY: string = "balanced";
const TYPING_MODE_MESSAGE: string = "message";
const THINKING_OFF: string = "off";
const FAST_MODE_ON: boolean = true;
const REASONING_OFF: string = "off";
const VERBOSE_OFF: string = "off";
const HUMAN_DELAY_OFF: string = "off";
const OLLAMA_MAX_TOKENS: number = 8192;
const OLLAMA_CLOUD_TIMEOUT_SECONDS: number = 300;
const COMPACTION_MODE: string = "default";
const KEEP_RECENT_TOKENS: number = 4000;
const RECENT_TURNS_PRESERVE: number = 3;
const COMPACTION_NOTIFY_USER: boolean = true;
const CONTEXT_PRUNE_MODE: string = "cache-ttl";
const CONTEXT_PRUNE_TTL: string = "30s";
const SILENT_REPLY_GROUP_DISALLOW: string = "disallow";
const OLLAMA_MODEL_ID: string = "deepseek-v4-flash";
const TEXT_INPUT: string = "text";
const IMAGE_INPUT: string = "image";
const IMAGE_MODEL_ID: string = "gemma4:cloud";
const IMAGE_MODEL_REF: string = "ollama-cloud/gemma4:cloud";
const IMAGE_ENABLED: boolean = true;
const IMAGE_ATTACHMENTS_MODE: string = "all";
const IMAGE_MAX_ATTACHMENTS: number = 4;
const OLLAMA_REASONING: boolean = false;
const VOICE_TURN: VoiceTurnBudget = voiceTurnBudget();
const DISCORD_NATIVE_SKILLS: boolean = true;
const GUILD_REQUIRE_MENTION: boolean = true;
const GUILD_CHANNEL_ENABLED: boolean = true;
const WILDCARD_CHANNEL: string = "*";
const VOICE_SESSION_TARGET_MODE: string = "target";
const GUILD_OPEN_USERS: string = "*";
const LOOP_DETECTION_ENABLED: boolean = true;
const TOOLS_PROFILE: string = "messaging";
const UPDATE_PLAN_ENABLED: boolean = false;
const MID_TURN_PRECHECK_ENABLED: boolean = true;
const ALLOWED_TOOLS: string[] = [
  "message",
  "web_search",
  "web_fetch",
  "x_search",
  "image",
  "exec",
  "process",
  "tts",
  "register_race_events",
];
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
  "browser",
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
const OLLAMA_BASE_URL: string = "https://ollama.com";
const OLLAMA_API: string = "ollama";
const OLLAMA_PROVIDER: string = "ollama";
const WEB_SEARCH_ENABLED: boolean = true;
const WEB_FETCH_ENABLED: boolean = true;
const DISCORD_PLUGIN: string = "discord";
const GROQ_PROVIDER: string = "groq";
const XAI_PLUGIN: string = "xai";
const XAI_API_KEY_NAME: string = "XAI_API_KEY";
const XAI_XSEARCH_ENABLED: boolean = true;
const EMPTY_ALIAS_COUNT: number = 0;
const STRIP_FISH_PLUGIN: string = "strip-fish-text-tags";
const STRIP_FISH_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/strip-fish-text-tags";
const EXPAND_X_PLUGIN: string = "expand-x-status";
const EXPAND_X_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/expand-x-status";
const CANONICALIZE_PBS_PLUGIN: string = "canonicalize-pbs-media";
const CANONICALIZE_PBS_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/canonicalize-pbs-media";
const MENTION_GATE_PLUGIN: string = "skip-leading-other-mention";
const MENTION_GATE_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/skip-leading-other-mention";
// Discord username for latin @-autocomplete. Guild nick and identityName stay スピキ.
const MENTION_GATE_DISCORD_USERNAME: string = "sukipi";
const CUSTOM_EMOJI_PLUGIN: string = "expand-custom-emoji";
const CUSTOM_EMOJI_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/expand-custom-emoji";
const CUSTOM_EMOJI_CACHE_PATH: string = "/home/openclaw/.openclaw/custom-emoji-cache.json";
const OUTBOUND_MENTIONS_PLUGIN: string = "rewrite-outbound-mentions";
const OUTBOUND_MENTIONS_PLUGIN_PATH: string =
  "/opt/voice-chat-bot/plugins/rewrite-outbound-mentions";
const OUTBOUND_MENTIONS_CACHE_PATH: string = "/home/openclaw/.openclaw/outbound-mention-cache.json";
const CHANNEL_NOTES_PLUGIN: string = "channel-notes";
const CHANNEL_NOTES_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/channel-notes";
const CHANNEL_NOTES_FILE: string = "memory/channel-notes.json";
const LATEST_IMAGE_PLUGIN: string = "latest-channel-image";
const LATEST_IMAGE_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/latest-channel-image";
const LATEST_IMAGE_CACHE_PATH: string = "/home/openclaw/.openclaw/image-description-cache.json";
const LATEST_IMAGE_HOOK_TIMEOUT_MS: number = 90_000;
const REPLY_SOURCE_PLUGIN: string = "reply-source-message";
const REPLY_SOURCE_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/reply-source-message";
const REPLY_SOURCE_HOOK_TIMEOUT_MS: number = 30_000;
const FISH_REALTIME_PLUGIN: string = "fish-realtime-voice";
const FISH_REALTIME_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/fish-realtime-voice";
const RACE_EVENTS_PLUGIN: string = "race-events";
const RACE_EVENTS_PLUGIN_PATH: string = "/opt/voice-chat-bot/plugins/race-events";
const PC_KEIBA_OAUTH_DB_NAME: string = "state/openclaw.sqlite";
const VOICE_STT_TTS_MODE: string = "stt-tts";
const PROMPT_HOOKS_ENABLED: boolean = true;
const PROMPT_INJECTION_DISABLED: boolean = false;
const DISCORD_OWNER_PREFIX: string = "discord:";
const PLUGIN_ALLOW: string[] = [
  GROQ_PROVIDER,
  FISH_PROVIDER,
  DISCORD_PLUGIN,
  OLLAMA_PROVIDER,
  XAI_PLUGIN,
  STRIP_FISH_PLUGIN,
  EXPAND_X_PLUGIN,
  CANONICALIZE_PBS_PLUGIN,
  MENTION_GATE_PLUGIN,
  CUSTOM_EMOJI_PLUGIN,
  OUTBOUND_MENTIONS_PLUGIN,
  CHANNEL_NOTES_PLUGIN,
  LATEST_IMAGE_PLUGIN,
  REPLY_SOURCE_PLUGIN,
  FISH_REALTIME_PLUGIN,
  RACE_EVENTS_PLUGIN,
];
const GROQ_STT_LANGUAGE: string = "ja";
const GROQ_STT_TIMEOUT_SECONDS: number = 20;
const SPEECH_STT_TYPE: string = "cli";
const SPEECH_STT_COMMAND: string = "/usr/local/bin/bun";
const SPEECH_STT_SCRIPT: string = "/opt/voice-chat-bot/src/speech-gated-stt.ts";
const SPEECH_STT_ATTACHMENT: string = "{{AttachmentPath}}";
const SPEECH_STT_PREFERRED: string = "groq/whisper-large-v3-turbo";
const GROQ_STT_MODEL_ID: string = "whisper-large-v3-turbo";
const LOG_LEVEL_DEBUG: string = "debug";
const AUDIO_SCOPE_ALLOW: string = "allow";
const AUDIO_ECHO_TRANSCRIPT: boolean = false;
const AUDIO_CAPABILITY: string = "audio";
const IMAGE_CAPABILITY: string = "image";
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
          renderDiscordAccount({
            bot,
            env: input.env,
            ...(voiceSession === undefined ? {} : { voiceSession }),
          }),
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
        fastModeDefault: FAST_MODE_ON,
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
    logging: {
      level: LOG_LEVEL_DEBUG,
      consoleLevel: LOG_LEVEL_DEBUG,
    },
    mcp: {
      servers: {
        [PC_KEIBA_MCP_SERVER]: {
          url: PC_KEIBA_MCP_URL,
          transport: MCP_TRANSPORT_STREAMABLE_HTTP,
          enabled: true,
          auth: MCP_AUTH_OAUTH,
          oauth: {
            scope: PC_KEIBA_MCP_SCOPE,
          },
          connectionTimeoutMs: MCP_CONNECTION_TIMEOUT_MS,
          requestTimeoutMs: MCP_REQUEST_TIMEOUT_MS,
        },
      },
    },
    plugins: {
      allow: PLUGIN_ALLOW,
      load: {
        paths: [
          STRIP_FISH_PLUGIN_PATH,
          EXPAND_X_PLUGIN_PATH,
          CANONICALIZE_PBS_PLUGIN_PATH,
          MENTION_GATE_PLUGIN_PATH,
          CUSTOM_EMOJI_PLUGIN_PATH,
          OUTBOUND_MENTIONS_PLUGIN_PATH,
          CHANNEL_NOTES_PLUGIN_PATH,
          LATEST_IMAGE_PLUGIN_PATH,
          REPLY_SOURCE_PLUGIN_PATH,
          FISH_REALTIME_PLUGIN_PATH,
          RACE_EVENTS_PLUGIN_PATH,
        ],
      },
      entries: {
        groq: { enabled: true },
        "fish-audio": { enabled: true },
        discord: { enabled: true },
        ollama: { enabled: true },
        xai: {
          enabled: true,
          config: xaiPluginConfig(input.env),
        },
        "strip-fish-text-tags": { enabled: true },
        "expand-x-status": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_HOOKS_ENABLED,
          },
        },
        "canonicalize-pbs-media": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_INJECTION_DISABLED,
          },
        },
        "skip-leading-other-mention": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_INJECTION_DISABLED,
          },
          config: mentionGateConfig(input),
        },
        "expand-custom-emoji": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_HOOKS_ENABLED,
          },
          config: customEmojiConfig(input),
        },
        "rewrite-outbound-mentions": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_INJECTION_DISABLED,
          },
          config: outboundMentionsConfig(input),
        },
        "channel-notes": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_HOOKS_ENABLED,
          },
          config: channelNotesConfig(input),
        },
        "latest-channel-image": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_HOOKS_ENABLED,
            timeouts: {
              before_prompt_build: LATEST_IMAGE_HOOK_TIMEOUT_MS,
            },
          },
          config: latestImageConfig(),
        },
        "fish-realtime-voice": { enabled: true },
        "race-events": {
          enabled: true,
          config: raceEventsPluginConfig(input),
        },
        "reply-source-message": {
          enabled: true,
          hooks: {
            allowConversationAccess: PROMPT_HOOKS_ENABLED,
            allowPromptInjection: PROMPT_HOOKS_ENABLED,
            timeouts: {
              before_prompt_build: REPLY_SOURCE_HOOK_TIMEOUT_MS,
            },
          },
        },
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
          api: OLLAMA_API,
          apiKey: ollamaApiKey(input.env),
          baseUrl: OLLAMA_BASE_URL,
          maxTokens: OLLAMA_MAX_TOKENS,
          timeoutSeconds: OLLAMA_CLOUD_TIMEOUT_SECONDS,
          models: [
            {
              id: OLLAMA_MODEL_ID,
              name: OLLAMA_MODEL_ID,
              reasoning: OLLAMA_REASONING,
              input: [TEXT_INPUT],
              maxTokens: OLLAMA_MAX_TOKENS,
              params: {
                thinking: OLLAMA_REASONING,
              },
            },
            {
              id: IMAGE_MODEL_ID,
              name: IMAGE_MODEL_ID,
              reasoning: OLLAMA_REASONING,
              input: [TEXT_INPUT, IMAGE_INPUT],
              maxTokens: OLLAMA_MAX_TOKENS,
              params: {
                thinking: OLLAMA_REASONING,
              },
            },
          ],
        },
        ollama: {
          api: OLLAMA_API,
          apiKey: ollamaApiKey(input.env),
          baseUrl: OLLAMA_BASE_URL,
        },
      },
    },
    messages: {
      groupChat: {
        historyLimit: VOICE_TURN.historyLimit,
      },
    },
    tools: {
      profile: TOOLS_PROFILE,
      alsoAllow: ALLOWED_TOOLS,
      deny: DENIED_TOOLS,
      updatePlan: UPDATE_PLAN_ENABLED,
      web: {
        search: {
          enabled: WEB_SEARCH_ENABLED,
          provider: OLLAMA_PROVIDER,
        },
        fetch: {
          enabled: WEB_FETCH_ENABLED,
        },
      },
      loopDetection: {
        enabled: LOOP_DETECTION_ENABLED,
      },
      media: {
        audio: {
          enabled: true,
          preferredModel: SPEECH_STT_PREFERRED,
          language: GROQ_STT_LANGUAGE,
          echoTranscript: AUDIO_ECHO_TRANSCRIPT,
          scope: {
            default: AUDIO_SCOPE_ALLOW,
            rules: [],
          },
        },
        image: {
          enabled: IMAGE_ENABLED,
          preferredModel: IMAGE_MODEL_REF,
          attachments: {
            mode: IMAGE_ATTACHMENTS_MODE,
            maxAttachments: IMAGE_MAX_ATTACHMENTS,
          },
        },
        models: [
          {
            provider: GROQ_PROVIDER,
            model: GROQ_STT_MODEL_ID,
            capabilities: [AUDIO_CAPABILITY],
            language: GROQ_STT_LANGUAGE,
          },
          {
            type: SPEECH_STT_TYPE,
            command: SPEECH_STT_COMMAND,
            args: [SPEECH_STT_SCRIPT, SPEECH_STT_ATTACHMENT],
            capabilities: [AUDIO_CAPABILITY],
            language: GROQ_STT_LANGUAGE,
            timeoutSeconds: GROQ_STT_TIMEOUT_SECONDS,
          },
          {
            provider: OLLAMA_CLOUD_PROVIDER,
            model: IMAGE_MODEL_ID,
            capabilities: [IMAGE_CAPABILITY],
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
        imageModel: {
          primary: IMAGE_MODEL_REF,
        },
        sandbox: {
          mode: SANDBOX_OFF,
        },
        typingMode: TYPING_MODE_MESSAGE,
        thinkingDefault: THINKING_OFF,
        fastModeDefault: FAST_MODE_ON,
        reasoningDefault: REASONING_OFF,
        verboseDefault: VERBOSE_OFF,
        humanDelay: {
          mode: HUMAN_DELAY_OFF,
        },
        params: {
          maxTokens: OLLAMA_MAX_TOKENS,
        },
        compaction: {
          mode: COMPACTION_MODE,
          keepRecentTokens: KEEP_RECENT_TOKENS,
          recentTurnsPreserve: RECENT_TURNS_PRESERVE,
          notifyUser: COMPACTION_NOTIFY_USER,
          midTurnPrecheck: {
            enabled: MID_TURN_PRECHECK_ENABLED,
          },
        },
        contextPruning: {
          mode: CONTEXT_PRUNE_MODE,
          ttl: CONTEXT_PRUNE_TTL,
        },
        silentReply: {
          group: SILENT_REPLY_GROUP_DISALLOW,
        },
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
        historyLimit: VOICE_TURN.historyLimit,
        actions: DISCORD_ACTIONS,
        commands: {
          native: true,
          nativeSkills: DISCORD_NATIVE_SKILLS,
        },
        accounts,
        guilds,
        ...renderedMentionAliases(input.fleet.mentionAliases),
        voice: {
          enabled: discordReady,
          mode: VOICE_STT_TTS_MODE,
          model: VOICE_TURN.voiceModel,
          captureSilenceGraceMs: VOICE_TURN.captureSilenceGraceMs,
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
  const tts: OpenClawTts = openClawTts(input);
  return {
    token: {
      source: SECRET_SOURCE,
      provider: SECRET_PROVIDER,
      id: input.bot.stacks.openclaw.tokenEnv,
    },
    ...(applicationId === undefined || applicationId.length === 0 ? {} : { applicationId }),
    voice: {
      enabled: true,
      mode: VOICE_STT_TTS_MODE,
      model: VOICE_TURN.voiceModel,
      tts,
      ...(input.voiceSession === undefined ? {} : { agentSession: input.voiceSession }),
    },
  };
}

function xaiPluginConfig(env: ProcessEnv): OpenClawXaiPluginConfig {
  const apiKeyName: string | undefined = presentEnvName(env, XAI_API_KEY_NAME);
  return apiKeyName === undefined
    ? { xSearch: { enabled: XAI_XSEARCH_ENABLED } }
    : {
        xSearch: { enabled: XAI_XSEARCH_ENABLED },
        webSearch: { apiKey: secretRef(apiKeyName) },
      };
}

function presentEnvName(env: ProcessEnv, name: string): string | undefined {
  const value: string | undefined = env[name];
  return value === undefined || value.length === 0 ? undefined : name;
}

function ollamaApiKey(env: ProcessEnv): SecretRef {
  return secretRef(resolveEnvName({ env, names: OLLAMA_KEY_NAMES }));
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

function channelNotesConfig(input: RenderOpenClawInput): OpenClawChannelNotesConfig {
  return {
    notesPath: `${input.workspacePrefix}/${firstBot(input.fleet.bots).id}/${CHANNEL_NOTES_FILE}`,
  };
}

function customEmojiConfig(input: RenderOpenClawInput): OpenClawCustomEmojiConfig {
  return {
    cachePath: CUSTOM_EMOJI_CACHE_PATH,
    guildIds: input.fleet.allowlist.guildIds,
  };
}

function outboundMentionsConfig(input: RenderOpenClawInput): OpenClawOutboundMentionsConfig {
  return {
    cachePath: OUTBOUND_MENTIONS_CACHE_PATH,
    guildIds: input.fleet.allowlist.guildIds,
    aliases: outboundMentionAliases(input.fleet.mentionAliases),
  };
}

function outboundMentionAliases(aliases: MentionAliases | undefined): MentionAliases {
  return aliases === undefined ? {} : aliases;
}

function latestImageConfig(): OpenClawLatestImageConfig {
  return {
    cachePath: LATEST_IMAGE_CACHE_PATH,
  };
}

function raceEventsPluginConfig(input: RenderOpenClawInput): OpenClawRaceEventsPluginConfig {
  const stateRoot: string = input.workspacePrefix.replace(/\/workspace$/u, "");
  return {
    defaultGuildId: input.fleet.rooms[0]?.guildId ?? input.fleet.allowlist.guildIds[0] ?? "unset",
    discordTokenEnv: firstBot(input.fleet.bots).stacks.openclaw.tokenEnv,
    mcpServerName: PC_KEIBA_MCP_SERVER,
    mcpUrl: PC_KEIBA_MCP_URL,
    oauthStateDb: `${stateRoot}/${PC_KEIBA_OAUTH_DB_NAME}`,
  };
}

function mentionGateConfig(input: RenderOpenClawInput): OpenClawMentionGateConfig {
  return {
    botUserIds: mentionGateBotUserIds(input),
    botNames: mentionGateBotNames(input),
    channelIds: mentionGateChannelIds(input.fleet.rooms),
  };
}

function mentionGateBotUserIds(input: RenderOpenClawInput): string[] {
  return uniqueStrings(
    input.fleet.bots.flatMap((bot: BotProfile) => applicationIdValues(input.env, bot)),
  );
}

function mentionGateBotNames(input: RenderOpenClawInput): string[] {
  return uniqueStrings([
    ...input.fleet.bots.map((bot: BotProfile) => bot.identityName),
    MENTION_GATE_DISCORD_USERNAME,
  ]);
}

function mentionGateChannelIds(rooms: DiscordRoom[]): string[] {
  return rooms
    .filter((room: DiscordRoom) => !room.requireMention)
    .map((room: DiscordRoom) => room.channelId);
}

function applicationIdValues(env: ProcessEnv, bot: BotProfile): string[] {
  const value: string | undefined = env[bot.stacks.openclaw.applicationIdEnv];
  return value === undefined || value.length === 0 ? [] : [value];
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values)];
}

function renderGuild(input: RenderGuildInput): OpenClawGuild {
  const rooms: DiscordRoom[] = input.rooms.filter(
    (room: DiscordRoom) => room.guildId === input.guildId,
  );
  return {
    requireMention: GUILD_REQUIRE_MENTION,
    users: [GUILD_OPEN_USERS],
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

function renderedMentionAliases(
  aliases: MentionAliases | undefined,
): { mentionAliases: MentionAliases } | Record<string, never> {
  return aliases === undefined || Object.keys(aliases).length === EMPTY_ALIAS_COUNT
    ? {}
    : { mentionAliases: aliases };
}
