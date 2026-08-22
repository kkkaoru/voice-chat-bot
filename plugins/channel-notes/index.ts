import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { isDiscordVoiceTurn } from "../../src/discord-voice-turn.ts";
import {
  lastMessageText,
  lookupChannelNotes,
  recordChannelTurn,
  type ChannelKind,
  type ChannelMeta,
  type ChannelNotesDeps,
} from "../../src/channel-notes.ts";

interface PromptBuildHookEvent {
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  messages?: unknown;
  context?: unknown;
}

interface AgentEndHookEvent {
  messages?: unknown;
  prompt?: unknown;
}

interface PromptBuildHookContext {
  messageProvider?: unknown;
}

interface AgentEndHookContext {
  channelId?: unknown;
  sessionKey?: unknown;
  pluginConfig?: unknown;
  messageProvider?: unknown;
}

interface ChannelNotesPluginConfig {
  notesPath: string;
}

interface DiscordChannelPayload {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  parent_id?: unknown;
}

const DISCORD_CHANNEL_URL: string = "https://discord.com/api/v10/channels/";
const DISCORD_TOKEN_ENV: string = "DISCORD_BOT_TOKEN_OPENCLAW_HANA";
const SESSION_CHANNEL_MARKER: string = ":channel:";
const DISCORD_KIND_BY_TYPE: Map<number, ChannelKind> = new Map([
  [0, "text"],
  [5, "text"],
  [10, "thread"],
  [11, "thread"],
  [12, "thread"],
  [15, "forum"],
  [16, "forum"],
]);

export default definePluginEntry({
  id: "channel-notes",
  name: "Record and look up Discord channel and forum notes",
  register(api) {
    const pluginConfig: unknown = readApiPluginConfig(api);
    api.on(
      "before_prompt_build",
      (event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) =>
        lookupFromEvent(event, hookContext, pluginConfig),
    );
    api.on("agent_end", (event: AgentEndHookEvent, ctx: AgentEndHookContext) =>
      recordFromEvent(event, ctx, pluginConfig),
    );
  },
});

function lookupFromEvent(
  event: PromptBuildHookEvent,
  hookContext: PromptBuildHookContext,
  pluginConfig: unknown,
) {
  if (isDiscordVoiceTurn({ messageProvider: hookContext.messageProvider, context: event.context })) {
    return undefined;
  }
  const config: ChannelNotesPluginConfig | undefined =
    readPluginConfig(event.context) ?? readPluginConfig(pluginConfig);
  return config === undefined
    ? undefined
    : lookupChannelNotes({ prompt: readPrompt(event) }, createDeps(config.notesPath));
}

async function recordFromEvent(
  event: AgentEndHookEvent,
  ctx: AgentEndHookContext,
  pluginConfig: unknown,
): Promise<void> {
  const config: ChannelNotesPluginConfig | undefined =
    readPluginConfig(pluginConfig) ?? readPluginConfig(ctx.pluginConfig) ?? readPluginConfig(ctx);
  const channelId: string | undefined = readChannelId(ctx);
  if (config === undefined || channelId === undefined) {
    return;
  }
  const userText: string = lastMessageText(event.messages, "user") || readString(event.prompt) || "";
  const assistantText: string = lastMessageText(event.messages, "assistant");
  await recordChannelTurn(
    {
      channelId,
      userText,
      assistantText,
      ...(await channelMetaFields(channelId)),
    },
    createDeps(config.notesPath),
  );
}

function createDeps(notesPath: string): ChannelNotesDeps {
  return {
    readNotes: () => readNotesFile(notesPath),
    writeNotes: (text: string) => writeNotesFile(notesPath, text),
  };
}

async function channelMetaFields(
  channelId: string,
): Promise<{ meta: ChannelMeta } | Record<string, never>> {
  const meta: ChannelMeta | undefined = await fetchChannelMeta(channelId);
  return meta === undefined ? {} : { meta };
}

async function fetchChannelMeta(channelId: string): Promise<ChannelMeta | undefined> {
  const token: string | undefined = process.env[DISCORD_TOKEN_ENV];
  if (token === undefined || token.length === 0) {
    return undefined;
  }
  const response: Response = await fetch(`${DISCORD_CHANNEL_URL}${channelId}`, {
    headers: { Authorization: `Bot ${token}` },
  });
  if (!response.ok) {
    return undefined;
  }
  return parseChannelMeta(await response.json());
}

function parseChannelMeta(value: unknown): ChannelMeta | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const payload: DiscordChannelPayload = value;
  const name: unknown = payload.name;
  const type: unknown = payload.type;
  const parentId: unknown = payload.parent_id;
  const kind: ChannelKind | undefined = typeof type === "number" ? DISCORD_KIND_BY_TYPE.get(type) : undefined;
  return typeof name === "string" && name.length > 0 && kind !== undefined
    ? {
        kind,
        name,
        ...(typeof parentId === "string" && parentId.length > 0 ? { parentId } : {}),
      }
    : undefined;
}

async function readNotesFile(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error: unknown) {
    if (isNotFound(error)) {
      return undefined;
    }
    throw error;
  }
}

async function writeNotesFile(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
}

function readApiPluginConfig(api: { pluginConfig?: unknown }): unknown {
  return api.pluginConfig;
}

function readPluginConfig(context: unknown): ChannelNotesPluginConfig | undefined {
  const pluginConfig: unknown = isRecord(context) ? (context["pluginConfig"] ?? context) : undefined;
  if (!isRecord(pluginConfig)) {
    return undefined;
  }
  const nested: unknown = pluginConfig["config"];
  return parseConfigFields(pluginConfig) ?? parseConfigFields(nested);
}

function parseConfigFields(value: unknown): ChannelNotesPluginConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const notesPath: unknown = value["notesPath"];
  return typeof notesPath === "string" && notesPath.length > 0 ? { notesPath } : undefined;
}

function readChannelId(ctx: AgentEndHookContext): string | undefined {
  const direct: string | undefined = readString(ctx.channelId);
  if (direct !== undefined) {
    return direct.startsWith("channel:") ? direct.slice("channel:".length) : direct;
  }
  const sessionKey: string | undefined = readString(ctx.sessionKey);
  if (sessionKey === undefined) {
    return undefined;
  }
  const index: number = sessionKey.lastIndexOf(SESSION_CHANNEL_MARKER);
  return index === -1 ? undefined : sessionKey.slice(index + SESSION_CHANNEL_MARKER.length);
}

function readPrompt(event: PromptBuildHookEvent): string {
  return [event.prompt, event.body, event.text]
    .filter((value: unknown): value is string => typeof value === "string")
    .join("\n");
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isNotFound(error: unknown): boolean {
  return isRecord(error) && error["code"] === "ENOENT";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
