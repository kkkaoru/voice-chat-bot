// Runs with bun.

import type { Allowlist } from "./allowlist.ts";
import type { BotEntryConfig, BotProfile, BotStackCredentials } from "./bot-profile.ts";
import { parseBotProfile, parseStackCredential } from "./bot-profile.ts";
import type { VoiceCommandMapping } from "./commands.ts";
import { listVoiceCommandMappings } from "./commands.ts";
import {
  isRecord,
  readRequiredBoolean,
  readRequiredString,
  readStringArray,
} from "./json-guard.ts";

interface DiscordRoom {
  guildId: string;
  channelId: string;
  requireMention: boolean;
}

interface MentionAliases {
  [handle: string]: string;
}

interface FleetFile {
  allowlist: Allowlist;
  rooms: DiscordRoom[];
  voiceSessionTarget?: string;
  mentionAliases?: MentionAliases;
  bots: BotEntryConfig[];
}

interface LoadedFleet {
  allowlist: Allowlist;
  rooms: DiscordRoom[];
  voiceSessionTarget?: string;
  mentionAliases?: MentionAliases;
  commands: VoiceCommandMapping[];
  bots: BotProfile[];
}

interface FileReader {
  readText: (path: string) => string;
}

interface LoadFleetInput {
  fleetPath: string;
  configRoot: string;
  reader: FileReader;
}

const MINIMUM_BOT_COUNT: number = 1;
const IDENTITY_FILE: string = "IDENTITY.md";
const SOUL_FILE: string = "SOUL.md";
const MEMORY_FILE: string = "MEMORY.md";
const VOICE_FILE: string = "voice.json";
const MENTION_AT_PREFIX: string = "@";

export type { DiscordRoom, FileReader, FleetFile, LoadFleetInput, LoadedFleet, MentionAliases };

export function parseFleetFile(text: string): FleetFile {
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) {
    throw new Error("fleet.json must be an object");
  }
  const allowlistValue: unknown = parsed["allowlist"];
  if (!isRecord(allowlistValue)) {
    throw new Error("fleet.json allowlist must be an object");
  }
  const botsValue: unknown = parsed["bots"];
  if (!Array.isArray(botsValue)) {
    throw new Error("fleet.json bots must be an array");
  }
  const bots: BotEntryConfig[] = botsValue.map((entry: unknown, index: number) =>
    parseBotEntry(entry, index),
  );
  if (bots.length < MINIMUM_BOT_COUNT) {
    throw new Error("fleet.json must define at least one Discord App bot identity");
  }
  return {
    allowlist: {
      guildIds: readStringArray(allowlistValue, "guildIds"),
      userIds: readStringArray(allowlistValue, "userIds"),
    },
    rooms: parseRooms(parsed["rooms"]),
    ...voiceSessionTargetFields(parsed["voiceSessionTarget"]),
    ...mentionAliasesFields(parsed["mentionAliases"]),
    bots,
  };
}

export function loadFleet(input: LoadFleetInput): LoadedFleet {
  const fleet: FleetFile = parseFleetFile(input.reader.readText(input.fleetPath));
  return {
    allowlist: fleet.allowlist,
    rooms: fleet.rooms,
    ...voiceSessionTargetFields(fleet.voiceSessionTarget),
    ...mentionAliasesFields(fleet.mentionAliases),
    commands: listVoiceCommandMappings(),
    bots: fleet.bots.map((entry: BotEntryConfig) =>
      parseBotProfile(entry, {
        identityMarkdown: input.reader.readText(
          joinPath(input.configRoot, entry.workspace, IDENTITY_FILE),
        ),
        soulMarkdown: input.reader.readText(joinPath(input.configRoot, entry.workspace, SOUL_FILE)),
        memoryMarkdown: input.reader.readText(
          joinPath(input.configRoot, entry.workspace, MEMORY_FILE),
        ),
        voiceJson: input.reader.readText(joinPath(input.configRoot, entry.workspace, VOICE_FILE)),
      }),
    ),
  };
}

function parseRooms(value: unknown): DiscordRoom[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("fleet.json rooms must be an array");
  }
  return value.map((entry: unknown, index: number) => parseRoom(entry, index));
}

function parseRoom(entry: unknown, index: number): DiscordRoom {
  if (!isRecord(entry)) {
    throw new Error(`fleet.json rooms[${String(index)}] must be an object`);
  }
  return {
    guildId: readRequiredString(entry, "guildId"),
    channelId: readRequiredString(entry, "channelId"),
    requireMention: readRequiredBoolean(entry, "requireMention"),
  };
}

function parseOptionalVoiceSessionTarget(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("fleet.json voiceSessionTarget must be a non-empty string");
  }
  return value;
}

function voiceSessionTargetFields(
  value: unknown,
): { voiceSessionTarget: string } | Record<string, never> {
  const target: string | undefined = parseOptionalVoiceSessionTarget(value);
  return target === undefined ? {} : { voiceSessionTarget: target };
}

function mentionAliasesFields(
  value: unknown,
): { mentionAliases: MentionAliases } | Record<string, never> {
  const aliases: MentionAliases | undefined = parseOptionalMentionAliases(value);
  return aliases === undefined ? {} : { mentionAliases: aliases };
}

function parseOptionalMentionAliases(value: unknown): MentionAliases | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new Error("fleet.json mentionAliases must be an object");
  }
  return Object.fromEntries(
    Object.entries(value).map((entry: [string, unknown]) => parseMentionAlias(entry)),
  );
}

function parseMentionAlias(entry: [string, unknown]): [string, string] {
  const handle: string = entry[0];
  const userId: unknown = entry[1];
  if (handle.length === 0) {
    throw new Error("fleet.json mentionAliases handle must be a non-empty string");
  }
  if (handle.startsWith(MENTION_AT_PREFIX)) {
    throw new Error("fleet.json mentionAliases handle must not start with @");
  }
  if (typeof userId !== "string" || userId.length === 0) {
    throw new Error(`fleet.json mentionAliases.${handle} must be a non-empty string`);
  }
  return [handle, userId];
}

function parseBotEntry(entry: unknown, index: number): BotEntryConfig {
  if (!isRecord(entry)) {
    throw new Error(`fleet.json bots[${String(index)}] must be an object`);
  }
  const stacksValue: unknown = entry["stacks"];
  if (!isRecord(stacksValue)) {
    throw new Error(`fleet.json bots[${String(index)}].stacks must be an object`);
  }
  const stacks: BotStackCredentials = {
    openclaw: parseStackCredential(
      stacksValue["openclaw"],
      `bots[${String(index)}].stacks.openclaw`,
    ),
    hermes: parseStackCredential(stacksValue["hermes"], `bots[${String(index)}].stacks.hermes`),
  };
  return {
    id: readRequiredString(entry, "id"),
    workspace: readRequiredString(entry, "workspace"),
    stacks,
  };
}

function joinPath(root: string, workspace: string, fileName: string): string {
  return `${root}/${workspace}/${fileName}`;
}
