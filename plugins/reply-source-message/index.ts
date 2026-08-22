import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { fetchXStatusHtml } from "../../src/expand-x-status.ts";
import {
  expandReplySourcePrompt,
  parseDiscordReplyScans,
  parseReplySourceMessage,
  promptForReplySource,
  readReplySourceChannelId,
  type DiscordReplyScan,
  type FetchChannelMessageInput,
  type ReplySourceDeps,
  type ReplySourceMessage,
} from "../../src/reply-source-message.ts";

interface PromptBuildHookEvent {
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  messages?: unknown;
  channelId?: unknown;
  context?: unknown;
}

interface PromptBuildHookContext {
  channelId?: unknown;
  sessionKey?: unknown;
  pluginConfig?: unknown;
  messageProvider?: unknown;
}

const DISCORD_MESSAGES_PREFIX: string = "https://discord.com/api/v10/channels/";
const DISCORD_MESSAGES_SUFFIX: string = "/messages?limit=30";
const DISCORD_TOKEN_ENV: string = "DISCORD_BOT_TOKEN_OPENCLAW_HANA";
const PROMPT_HOOK_TIMEOUT_MS: number = 30_000;

export default definePluginEntry({
  id: "reply-source-message",
  name: "Inject the Discord reply source before the model turn",
  register(api) {
    const pluginConfig: unknown = api.pluginConfig;
    api.on(
      "before_prompt_build",
      (event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) =>
        expandFromEvent(event, {
          channelId: hookContext.channelId,
          sessionKey: hookContext.sessionKey,
          pluginConfig: hookContext.pluginConfig ?? pluginConfig,
        }),
      { timeoutMs: PROMPT_HOOK_TIMEOUT_MS },
    );
  },
});

function expandFromEvent(event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) {
  const prompt: string = promptForReplySource(event);
  const channelId: string | undefined = readReplySourceChannelId({
    channelId: event.channelId ?? hookContext.channelId,
    context: event.context,
    sessionKey: sessionKeyFrom(event.context) ?? hookContext.sessionKey,
  });
  return expandReplySourcePrompt(
    {
      prompt,
      channelId,
      messageProvider: hookContext.messageProvider,
      context: event.context,
    },
    createDeps(),
  );
}

function createDeps(): ReplySourceDeps {
  return {
    listChannelMessages,
    fetchChannelMessage,
    fetchXStatusHtml,
  };
}

async function listChannelMessages(channelId: string): Promise<DiscordReplyScan[]> {
  const response: Response = await fetch(`${DISCORD_MESSAGES_PREFIX}${channelId}${DISCORD_MESSAGES_SUFFIX}`, {
    headers: {
      Authorization: `Bot ${requiredEnv(DISCORD_TOKEN_ENV)}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Discord channel message list failed: ${response.status}`);
  }
  return parseDiscordReplyScans(await response.json());
}

async function fetchChannelMessage(
  input: FetchChannelMessageInput,
): Promise<ReplySourceMessage | undefined> {
  const response: Response = await fetch(
    `${DISCORD_MESSAGES_PREFIX}${input.channelId}/messages/${input.messageId}`,
    {
      headers: {
        Authorization: `Bot ${requiredEnv(DISCORD_TOKEN_ENV)}`,
      },
    },
  );
  if (!response.ok) {
    return undefined;
  }
  return parseReplySourceMessage(await response.json());
}

function sessionKeyFrom(context: unknown): unknown {
  return isRecord(context) ? context["sessionKey"] : undefined;
}

function requiredEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
