import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import {
  imageFetchRequest,
  type ImageFetchRequest,
} from "../../src/canonicalize-pbs-media.ts";
import {
  expandLatestChannelImagePrompt,
  parseDiscordChannelMessages,
  promptForLatestChannelImage,
  readLatestImageChannelId,
  type DiscordChannelMessage,
  type FetchChannelMessageInput,
  type LatestChannelImageDeps,
} from "../../src/latest-channel-image.ts";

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

interface LatestChannelImagePluginConfig {
  cachePath: string;
}

const OLLAMA_CHAT_URL: string = "https://ollama.com/api/chat";
const OLLAMA_VISION_MODEL: string = "gemma4:cloud";
const DISCORD_MESSAGES_PREFIX: string = "https://discord.com/api/v10/channels/";
const DISCORD_MESSAGES_SUFFIX: string = "/messages?limit=30";
const DISCORD_TOKEN_ENV: string = "DISCORD_BOT_TOKEN_OPENCLAW_HANA";
const OLLAMA_KEY_ENVS: string[] = ["OLLAMA_CLOUD_API_KEY", "OLLAMA_API_KEY"];
const VISION_PROMPT: string =
  "Describe this Discord image in a few short Japanese sentences. Mention notable text in the image.";
const PROMPT_HOOK_TIMEOUT_MS: number = 90_000;

export default definePluginEntry({
  id: "latest-channel-image",
  name: "Resolve the current Discord image before the model turn",
  register(api) {
    const pluginConfig: unknown = readApiPluginConfig(api);
    api.on(
      "before_prompt_build",
      (event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) =>
        expandFromEvent(event, hookContext, pluginConfig),
      { timeoutMs: PROMPT_HOOK_TIMEOUT_MS },
    );
  },
});

function expandFromEvent(
  event: PromptBuildHookEvent,
  hookContext: PromptBuildHookContext,
  pluginConfig: unknown,
) {
  const config: LatestChannelImagePluginConfig | undefined =
    readPluginConfig(event.context) ??
    readPluginConfig(hookContext.pluginConfig) ??
    readPluginConfig(pluginConfig);
  const prompt: string = promptForLatestChannelImage(event);
  const channelId: string | undefined = readLatestImageChannelId({
    channelId: event.channelId ?? hookContext.channelId,
    context: event.context,
    sessionKey: sessionKeyFrom(event.context) ?? hookContext.sessionKey,
  });
  return config === undefined
    ? undefined
    : expandLatestChannelImagePrompt(
        {
          prompt,
          channelId,
          messageProvider: hookContext.messageProvider,
          context: event.context,
        },
        createDeps(config),
      );
}

function createDeps(config: LatestChannelImagePluginConfig): LatestChannelImageDeps {
  return {
    readCache: () => readCacheFile(config.cachePath),
    writeCache: (text: string) => writeCacheFile(config.cachePath, text),
    listChannelMessages,
    fetchImage,
    describeImage,
    fetchChannelMessage,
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

async function listChannelMessages(channelId: string): Promise<DiscordChannelMessage[]> {
  const response: Response = await fetch(`${DISCORD_MESSAGES_PREFIX}${channelId}${DISCORD_MESSAGES_SUFFIX}`, {
    headers: {
      Authorization: `Bot ${requiredEnv(DISCORD_TOKEN_ENV)}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Discord channel message list failed: ${response.status}`);
  }
  return parseDiscordChannelMessages(await response.json());
}

async function fetchChannelMessage(
  input: FetchChannelMessageInput,
): Promise<DiscordChannelMessage | undefined> {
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
  return parseDiscordChannelMessages([await response.json()])[0];
}

async function fetchImage(url: string): Promise<Uint8Array> {
  const request: ImageFetchRequest = imageFetchRequest(url, requiredEnv(DISCORD_TOKEN_ENV));
  const response: Response = await fetch(request.url, {
    headers: request.headers,
  });
  if (!response.ok) {
    throw new Error(`Discord image fetch failed: ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function describeImage(bytes: Uint8Array): Promise<string> {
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
          content: VISION_PROMPT,
          images: [Buffer.from(bytes).toString("base64")],
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Discord image vision failed: ${response.status}`);
  }
  return readOllamaContent(await response.json());
}

function readOllamaContent(value: unknown): string {
  if (!isRecord(value)) {
    throw new Error("Discord image vision returned a non-object");
  }
  const message: unknown = value["message"];
  if (!isRecord(message)) {
    throw new Error("Discord image vision returned no message");
  }
  const content: unknown = message["content"];
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("Discord image vision returned empty content");
  }
  return content.trim();
}

function readApiPluginConfig(api: { pluginConfig?: unknown }): unknown {
  return api.pluginConfig;
}

function readPluginConfig(context: unknown): LatestChannelImagePluginConfig | undefined {
  const pluginConfig: unknown = isRecord(context) ? (context["pluginConfig"] ?? context) : undefined;
  if (!isRecord(pluginConfig)) {
    return undefined;
  }
  const nested: unknown = pluginConfig["config"];
  return parseConfigFields(pluginConfig) ?? parseConfigFields(nested);
}

function parseConfigFields(value: unknown): LatestChannelImagePluginConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const cachePath: unknown = value["cachePath"];
  return typeof cachePath === "string" && cachePath.length > 0 ? { cachePath } : undefined;
}

function sessionKeyFrom(context: unknown): unknown {
  return isRecord(context) ? context["sessionKey"] : undefined;
}

function firstPresent(names: string[]): string {
  const found: string | undefined = names.find((name: string) => {
    const value: string | undefined = process.env[name];
    return value !== undefined && value.length > 0;
  });
  if (found === undefined) {
    throw new Error("Missing Ollama API key for Discord image vision");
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
