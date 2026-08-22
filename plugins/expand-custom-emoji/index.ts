import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { isDiscordVoiceTurn } from "../../src/discord-voice-turn.ts";
import {
  expandCustomEmojiPrompt,
  rewriteOutboundCustomEmojiMessage,
  type CustomEmojiDeps,
  type CustomEmojiRef,
} from "../../src/custom-emoji.ts";

interface PromptBuildHookEvent {
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  messages?: unknown;
  context?: unknown;
}

interface PromptBuildHookContext {
  messageProvider?: unknown;
}

interface MessageSendingHookEvent {
  content?: unknown;
  context?: unknown;
}

interface MessageSendingHookContext {
  pluginConfig?: unknown;
}

interface CustomEmojiPluginConfig {
  cachePath: string;
  guildIds: string[];
}

interface PluginApi {
  pluginConfig?: unknown;
  on: (
    hook: "before_prompt_build" | "message_sending",
    handler: (
      event: PromptBuildHookEvent & MessageSendingHookEvent,
      ctx: PromptBuildHookContext & MessageSendingHookContext,
    ) => unknown,
  ) => void;
}

const OLLAMA_CHAT_URL: string = "https://ollama.com/api/chat";
const OLLAMA_VISION_MODEL: string = "gemma4:cloud";
const DISCORD_API_PREFIX: string = "https://discord.com/api/v10/guilds/";
const DISCORD_TOKEN_ENV: string = "DISCORD_BOT_TOKEN_OPENCLAW_HANA";
const OLLAMA_KEY_ENVS: string[] = ["OLLAMA_CLOUD_API_KEY", "OLLAMA_API_KEY"];
const VISION_PROMPT_PREFIX: string =
  "Describe this Discord custom emoji in one short Japanese sentence. Name: ";

export default definePluginEntry({
  id: "expand-custom-emoji",
  name: "Describe Discord custom emoji before the model turn",
  register(api) {
    const pluginApi: PluginApi = api;
    pluginApi.on(
      "before_prompt_build",
      (event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) =>
        expandFromEvent(event, hookContext, pluginApi.pluginConfig),
    );
    pluginApi.on(
      "message_sending",
      (event: MessageSendingHookEvent, hookContext: MessageSendingHookContext) =>
        rewriteOutboundFromEvent(event, hookContext, pluginApi.pluginConfig),
    );
  },
});

function expandFromEvent(
  event: PromptBuildHookEvent,
  hookContext: PromptBuildHookContext,
  pluginConfig: unknown,
) {
  if (isDiscordVoiceTurn({ messageProvider: hookContext.messageProvider, context: event.context })) {
    return undefined;
  }
  const config: CustomEmojiPluginConfig | undefined =
    readPluginConfig(event.context) ?? readPluginConfig(pluginConfig);
  const prompt: string = readPrompt(event);
  return config === undefined
    ? undefined
    : expandCustomEmojiPrompt({ prompt, guildIds: config.guildIds }, createDeps(config));
}

async function rewriteOutboundFromEvent(
  event: MessageSendingHookEvent,
  hookContext: MessageSendingHookContext,
  pluginConfig: unknown,
): Promise<{ content: string } | undefined> {
  if (typeof event.content !== "string") {
    return undefined;
  }
  const config: CustomEmojiPluginConfig | undefined =
    readPluginConfig(event.context) ??
    readPluginConfig(hookContext.pluginConfig) ??
    readPluginConfig(pluginConfig);
  if (config === undefined) {
    return undefined;
  }
  try {
    const rewritten: string = await rewriteOutboundCustomEmojiMessage(
      {
        text: event.content,
        guildIds: config.guildIds,
        cacheText: await readCacheFile(config.cachePath),
      },
      {
        listGuildEmojis,
        writeCache: (text: string) => writeCacheFile(config.cachePath, text),
      },
    );
    return rewritten === event.content ? undefined : { content: rewritten };
  } catch (error: unknown) {
    console.error("Failed to rewrite outbound Discord custom emoji", error);
    return undefined;
  }
}

function createDeps(config: CustomEmojiPluginConfig): CustomEmojiDeps {
  return {
    readCache: () => readCacheFile(config.cachePath),
    writeCache: (text: string) => writeCacheFile(config.cachePath, text),
    fetchImage: fetchEmojiImage,
    describeImage: describeEmojiImage,
    listGuildEmojis,
  };
}

async function readCacheFile(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error: unknown) {
    if (isNotFound(error)) {
      return undefined;
    }
    throw error;
  }
}

async function writeCacheFile(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
}

async function fetchEmojiImage(url: string): Promise<Uint8Array> {
  const response: Response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Custom emoji image fetch failed: ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function describeEmojiImage(input: { name: string; bytes: Uint8Array }): Promise<string> {
  const response: Response = await fetch(OLLAMA_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requiredEnv(firstPresent(OLLAMA_KEY_ENVS))}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OLLAMA_VISION_MODEL,
      stream: false,
      think: false,
      messages: [
        {
          role: "user",
          content: `${VISION_PROMPT_PREFIX}${input.name}`,
          images: [Buffer.from(input.bytes).toString("base64")],
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Custom emoji vision failed: ${response.status}`);
  }
  return readOllamaContent(await response.json());
}

async function listGuildEmojis(guildId: string): Promise<CustomEmojiRef[]> {
  const response: Response = await fetch(`${DISCORD_API_PREFIX}${guildId}/emojis`, {
    headers: {
      Authorization: `Bot ${requiredEnv(DISCORD_TOKEN_ENV)}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Guild emoji list failed: ${response.status}`);
  }
  return parseGuildEmojis(await response.json());
}

function parseGuildEmojis(value: unknown): CustomEmojiRef[] {
  return Array.isArray(value) ? value.flatMap(parseGuildEmoji) : [];
}

function parseGuildEmoji(value: unknown): CustomEmojiRef[] {
  if (!isRecord(value)) {
    return [];
  }
  const name: unknown = value["name"];
  const id: unknown = value["id"];
  const animated: unknown = value["animated"];
  return typeof name === "string" && typeof id === "string" && typeof animated === "boolean"
    ? [{ name, id, animated }]
    : [];
}

function readOllamaContent(value: unknown): string {
  if (!isRecord(value)) {
    throw new Error("Custom emoji vision returned a non-object");
  }
  const message: unknown = value["message"];
  if (!isRecord(message)) {
    throw new Error("Custom emoji vision returned no message");
  }
  const content: unknown = message["content"];
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("Custom emoji vision returned empty content");
  }
  return content.trim();
}

function readPluginConfig(context: unknown): CustomEmojiPluginConfig | undefined {
  const pluginConfig: unknown = isRecord(context) ? (context["pluginConfig"] ?? context) : undefined;
  if (!isRecord(pluginConfig)) {
    return undefined;
  }
  const nested: unknown = pluginConfig["config"];
  return parseConfigFields(pluginConfig) ?? parseConfigFields(nested);
}

function parseConfigFields(value: unknown): CustomEmojiPluginConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const cachePath: unknown = value["cachePath"];
  const guildIds: unknown = value["guildIds"];
  return typeof cachePath === "string" &&
    cachePath.length > 0 &&
    Array.isArray(guildIds) &&
    guildIds.every((entry: unknown) => typeof entry === "string")
    ? { cachePath, guildIds }
    : undefined;
}

function readPrompt(event: PromptBuildHookEvent): string {
  return [...stringFields(event), ...messageContents(event.messages)].join("\n");
}

function stringFields(event: PromptBuildHookEvent): string[] {
  return [event.prompt, event.body, event.text].filter(
    (value: unknown): value is string => typeof value === "string",
  );
}

function messageContents(messages: unknown): string[] {
  return Array.isArray(messages) ? messages.map(readMessageContent) : [];
}

function readMessageContent(message: unknown): string {
  return hasStringContent(message) ? message.content : "";
}

function hasStringContent(message: unknown): message is { content: string } {
  return (
    typeof message === "object" &&
    message !== null &&
    "content" in message &&
    typeof message.content === "string"
  );
}

function firstPresent(names: string[]): string {
  const found: string | undefined = names.find((name: string) => {
    const value: string | undefined = process.env[name];
    return value !== undefined && value.length > 0;
  });
  if (found === undefined) {
    throw new Error("Missing Ollama API key for custom emoji vision");
  }
  return found;
}

function requiredEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

function isNotFound(error: unknown): boolean {
  return isRecord(error) && error["code"] === "ENOENT";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
