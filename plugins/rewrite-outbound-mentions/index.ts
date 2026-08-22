import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import {
  parseGuildMembers,
  rewriteOutboundMentionMessage,
  type MentionPerson,
} from "../../src/outbound-mentions.ts";

interface MessageSendingHookEvent {
  content?: unknown;
  context?: unknown;
}

interface MessageSendingHookContext {
  pluginConfig?: unknown;
}

interface OutboundMentionsPluginConfig {
  cachePath: string;
  guildIds: string[];
  aliases: Record<string, string>;
}

interface PluginApi {
  pluginConfig?: unknown;
  on: (
    hook: "message_sending",
    handler: (
      event: MessageSendingHookEvent,
      ctx: MessageSendingHookContext,
    ) => unknown,
  ) => void;
}

const DISCORD_API_PREFIX: string = "https://discord.com/api/v10/guilds/";
const DISCORD_MEMBERS_SUFFIX: string = "/members?limit=1000";
const DISCORD_TOKEN_ENV: string = "DISCORD_BOT_TOKEN_OPENCLAW_HANA";

export default definePluginEntry({
  id: "rewrite-outbound-mentions",
  name: "Rewrite known Discord @names to user mentions before send",
  register(api) {
    const pluginApi: PluginApi = api;
    pluginApi.on(
      "message_sending",
      (event: MessageSendingHookEvent, hookContext: MessageSendingHookContext) =>
        rewriteOutboundFromEvent(event, hookContext, pluginApi.pluginConfig),
    );
  },
});

async function rewriteOutboundFromEvent(
  event: MessageSendingHookEvent,
  hookContext: MessageSendingHookContext,
  pluginConfig: unknown,
): Promise<{ content: string } | undefined> {
  if (typeof event.content !== "string") {
    return undefined;
  }
  const config: OutboundMentionsPluginConfig | undefined =
    readPluginConfig(event.context) ??
    readPluginConfig(hookContext.pluginConfig) ??
    readPluginConfig(pluginConfig);
  if (config === undefined) {
    return undefined;
  }
  try {
    const rewritten: string = await rewriteOutboundMentionMessage(
      {
        text: event.content,
        guildIds: config.guildIds,
        aliases: config.aliases,
        cacheText: await readCacheFile(config.cachePath),
      },
      {
        listGuildMembers,
        writeCache: (text: string) => writeCacheFile(config.cachePath, text),
      },
    );
    return rewritten === event.content ? undefined : { content: rewritten };
  } catch (error: unknown) {
    console.error("Failed to rewrite outbound Discord mentions", error);
    return undefined;
  }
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

async function listGuildMembers(guildId: string): Promise<MentionPerson[]> {
  const response: Response = await fetch(`${DISCORD_API_PREFIX}${guildId}${DISCORD_MEMBERS_SUFFIX}`, {
    headers: {
      Authorization: `Bot ${requiredEnv(DISCORD_TOKEN_ENV)}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Guild member list failed: ${response.status}`);
  }
  return parseGuildMembers(await response.json());
}

function readPluginConfig(context: unknown): OutboundMentionsPluginConfig | undefined {
  const pluginConfig: unknown = isRecord(context) ? (context["pluginConfig"] ?? context) : undefined;
  if (!isRecord(pluginConfig)) {
    return undefined;
  }
  const nested: unknown = pluginConfig["config"];
  return parseConfigFields(pluginConfig) ?? parseConfigFields(nested);
}

function parseConfigFields(value: unknown): OutboundMentionsPluginConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const cachePath: unknown = value["cachePath"];
  const guildIds: unknown = value["guildIds"];
  const aliases: Record<string, string> | undefined = parseAliases(value["aliases"]);
  return typeof cachePath === "string" &&
    cachePath.length > 0 &&
    Array.isArray(guildIds) &&
    guildIds.every((entry: unknown) => typeof entry === "string") &&
    aliases !== undefined
    ? { cachePath, guildIds, aliases }
    : undefined;
}

function parseAliases(value: unknown): Record<string, string> | undefined {
  return isRecord(value) && Object.values(value).every((entry: unknown) => typeof entry === "string")
    ? Object.fromEntries(
        Object.entries(value).flatMap(([handle, userId]: [string, unknown]) =>
          typeof userId === "string" && handle.length > 0 && userId.length > 0
            ? [[handle, userId]]
            : [],
        ),
      )
    : undefined;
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
