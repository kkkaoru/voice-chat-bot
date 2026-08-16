// Runs with bun.

import { isRecord, readRequiredString } from "./json-guard.ts";

interface BotVoice {
  provider: string;
  speakerVoice: string;
  mode: string;
}

interface StackVoices {
  openclaw: BotVoice;
  hermes: BotVoice;
}

interface StackCredential {
  accountId: string;
  tokenEnv: string;
  applicationIdEnv: string;
}

interface BotStackCredentials {
  openclaw: StackCredential;
  hermes: StackCredential;
}

interface BotProfile {
  id: string;
  workspace: string;
  stacks: BotStackCredentials;
  identityName: string;
  persona: string;
  memory: string;
  voice: StackVoices;
}

interface BotWorkspaceFiles {
  identityMarkdown: string;
  soulMarkdown: string;
  memoryMarkdown: string;
  voiceJson: string;
}

interface BotEntryConfig {
  id: string;
  workspace: string;
  stacks: BotStackCredentials;
}

const IDENTITY_NAME_PREFIX: string = "# ";
const NAME_FIELD_PREFIX: string = "name:";

export type {
  BotEntryConfig,
  BotProfile,
  BotStackCredentials,
  BotVoice,
  BotWorkspaceFiles,
  StackCredential,
  StackVoices,
};

export function parseBotVoice(record: Record<string, unknown>): BotVoice {
  return {
    provider: readRequiredString(record, "provider"),
    speakerVoice: readRequiredString(record, "speakerVoice"),
    mode: readRequiredString(record, "mode"),
  };
}

export function parseStackVoices(voiceJson: string): StackVoices {
  const parsed: unknown = JSON.parse(voiceJson);
  if (!isRecord(parsed)) {
    throw new Error("voice.json must be an object");
  }
  const openclawValue: unknown = parsed["openclaw"];
  const hermesValue: unknown = parsed["hermes"];
  if (!isRecord(openclawValue) || !isRecord(hermesValue)) {
    throw new Error("voice.json must include openclaw and hermes objects");
  }
  return {
    openclaw: parseBotVoice(openclawValue),
    hermes: parseBotVoice(hermesValue),
  };
}

export function parseIdentityName(identityMarkdown: string): string {
  const lines: string[] = identityMarkdown.split("\n");
  const heading: string | undefined = lines.find((line: string) =>
    line.startsWith(IDENTITY_NAME_PREFIX),
  );
  if (heading !== undefined) {
    return heading.slice(IDENTITY_NAME_PREFIX.length).trim();
  }
  const named: string | undefined = lines.find((line: string) =>
    line.toLowerCase().startsWith(NAME_FIELD_PREFIX),
  );
  if (named === undefined) {
    throw new Error("IDENTITY.md must start with a heading or name: field");
  }
  return named.slice(NAME_FIELD_PREFIX.length).trim();
}

export function parseBotProfile(entry: BotEntryConfig, files: BotWorkspaceFiles): BotProfile {
  return {
    id: entry.id,
    workspace: entry.workspace,
    stacks: entry.stacks,
    identityName: parseIdentityName(files.identityMarkdown),
    persona: files.soulMarkdown,
    memory: files.memoryMarkdown,
    voice: parseStackVoices(files.voiceJson),
  };
}

export function parseStackCredential(value: unknown, label: string): StackCredential {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object`);
  }
  return {
    accountId: readRequiredString(value, "accountId"),
    tokenEnv: readRequiredString(value, "tokenEnv"),
    applicationIdEnv: readRequiredString(value, "applicationIdEnv"),
  };
}
