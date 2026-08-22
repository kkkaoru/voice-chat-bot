// Runs with bun.

interface MentionGateConfig {
  botUserIds: string[];
  botNames: string[];
  channelIds: string[];
}

interface MentionGateInput {
  text: string;
  channelId: string;
  botUserIds: string[];
  botNames: string[];
  channelIds: string[];
}

interface MentionCheckInput {
  text: string;
  botUserIds: string[];
  botNames: string[];
}

interface AgentRunHookEvent {
  prompt?: unknown;
  cleanedBody?: unknown;
  body?: unknown;
  text?: unknown;
  channelId?: unknown;
  context?: unknown;
}

interface AgentRunHookContext {
  channelId?: unknown;
  sessionKey?: unknown;
  pluginConfig?: unknown;
}

interface AgentReplySilence {
  handled: boolean;
}

interface OutboundCancel {
  cancel: boolean;
}

interface OutboundSkipCheck {
  content: string;
  sessionKey?: unknown;
  channelId?: unknown;
}

const LEADING_WHITESPACE: RegExp = /^[\s\u200b\ufeff]+/;
const LEADING_USER_MENTION: RegExp = /^<@!?(\d+)>/;
const LEADING_AT_NAME: RegExp = /^@([^\s@]+)/;
const SENDER_PREFIX: RegExp = /^[^\n:]{1,120}:\s+/;
const ENVELOPE_TAG: RegExp = /^\[[^\]]+\]\s*/;
const CHANNEL_PREFIX: string = "channel:";
const SESSION_CHANNEL_MARKER: string = ":channel:";
const CURRENT_MESSAGE_MARKER: string = "[Current message - respond to this]";
const BROADCAST_NAMES: string[] = ["everyone", "here"];
const SILENCE_HANDLED: boolean = true;
const SILENT_REPLY_TOKEN: string = "NO_REPLY";
const EMPTY_REPLY_FALLBACK: string =
  "No reply was generated for this message. This is usually a temporary model failure - please try again.";
const SKIPPED_SESSION_KEYS: Set<string> = new Set<string>();

export type {
  AgentReplySilence,
  AgentRunHookContext,
  AgentRunHookEvent,
  MentionCheckInput,
  MentionGateConfig,
  MentionGateInput,
  OutboundCancel,
  OutboundSkipCheck,
};

export function leadingUserMentionId(text: string): string | undefined {
  const match: RegExpMatchArray | null = stripEnvelope(text).match(LEADING_USER_MENTION);
  return match === null ? undefined : match[1];
}

export function leadingAtMentionName(text: string): string | undefined {
  const match: RegExpMatchArray | null = stripEnvelope(text).match(LEADING_AT_NAME);
  return match === null ? undefined : match[1];
}

export function startsWithNonBotUserMention(input: MentionCheckInput): boolean {
  const mentionId: string | undefined = leadingUserMentionId(input.text);
  return mentionId === undefined
    ? isLeadingOtherAtName(input)
    : !input.botUserIds.includes(mentionId);
}

export function shouldSkipLeadingOtherMention(input: MentionGateInput): boolean {
  return (
    isGatedChannel(input.channelId, input.channelIds) &&
    startsWithNonBotUserMention({
      text: input.text,
      botUserIds: input.botUserIds,
      botNames: input.botNames,
    })
  );
}

export function isSilentUserMessage(text: string): boolean {
  return stripEnvelope(text).length === 0;
}

export function silenceLeadingOtherMention(
  event: AgentRunHookEvent,
  hookContext: AgentRunHookContext,
): AgentReplySilence | undefined {
  // Empty cleanedBody is not silence: mention-only bot pings are stripped to empty
  // and must reach the agent so reply-source can inject the parent.
  const text: string | undefined = firstString([
    event.cleanedBody,
    event.prompt,
    event.body,
    event.text,
  ]);
  const config: MentionGateConfig | undefined = readMentionGateConfig(event, hookContext);
  const channelId: string | undefined = firstString([
    event.channelId,
    hookContext.channelId,
    channelIdFromSessionKey(hookContext.sessionKey),
  ]);
  const skipped: AgentReplySilence | undefined =
    config === undefined || text === undefined || channelId === undefined
      ? undefined
      : maybeSilence({
          text,
          channelId,
          botUserIds: config.botUserIds,
          botNames: config.botNames,
          channelIds: config.channelIds,
        });
  rememberOrForgetSkip(skipped, hookContext.sessionKey, channelId);
  return skipped;
}

export function cancelLeadingOtherMentionOutbound(
  input: OutboundSkipCheck,
): OutboundCancel | undefined {
  return shouldCancelSkippedOutbound(input) ? { cancel: SILENCE_HANDLED } : undefined;
}

function maybeSilence(input: MentionGateInput): AgentReplySilence | undefined {
  return shouldSkipLeadingOtherMention(input) ? { handled: SILENCE_HANDLED } : undefined;
}

function rememberOrForgetSkip(
  skipped: AgentReplySilence | undefined,
  sessionKey: unknown,
  channelId: string | undefined,
): void {
  const keys: string[] = skipKeys(sessionKey, channelId);
  if (skipped === undefined) {
    keys.map((key: string) => SKIPPED_SESSION_KEYS.delete(key));
    return;
  }
  keys.map((key: string) => SKIPPED_SESSION_KEYS.add(key));
}

function shouldCancelSkippedOutbound(input: OutboundSkipCheck): boolean {
  const keys: string[] = skipKeys(input.sessionKey, firstString([input.channelId]));
  return (
    keys.some((key: string) => SKIPPED_SESSION_KEYS.has(key)) &&
    isSkippedOutboundPayload(input.content) &&
    consumeSkipAfterOutbound(keys, input.content)
  );
}

function consumeSkipAfterOutbound(keys: string[], content: string): boolean {
  if (content === EMPTY_REPLY_FALLBACK) {
    [
      ...keys,
      ...keys.flatMap((key: string) => {
        const channelId: string | undefined = channelIdFromSessionKey(key);
        return channelId === undefined ? [] : [channelId];
      }),
    ].map((key: string) => SKIPPED_SESSION_KEYS.delete(key));
  }
  return true;
}

function isSkippedOutboundPayload(content: string): boolean {
  return content === SILENT_REPLY_TOKEN || content === EMPTY_REPLY_FALLBACK;
}

function skipKeys(sessionKey: unknown, channelId: string | undefined): string[] {
  return [firstString([sessionKey]), channelId].filter(
    (key: string | undefined): key is string => key !== undefined,
  );
}

function isLeadingOtherAtName(input: MentionCheckInput): boolean {
  const name: string | undefined = leadingAtMentionName(input.text);
  return name !== undefined && !isBroadcastName(name) && !isBotName(name, input.botNames);
}

function isBroadcastName(name: string): boolean {
  return BROADCAST_NAMES.includes(name.toLowerCase());
}

function isBotName(name: string, botNames: string[]): boolean {
  const lowered: string = name.toLowerCase();
  return botNames.some((botName: string) => botName.toLowerCase() === lowered);
}

function isGatedChannel(channelId: string, channelIds: string[]): boolean {
  return channelIds.includes(normalizeChannelId(channelId));
}

function normalizeChannelId(channelId: string): string {
  return channelId.startsWith(CHANNEL_PREFIX) ? channelId.slice(CHANNEL_PREFIX.length) : channelId;
}

function channelIdFromSessionKey(sessionKey: unknown): string | undefined {
  if (typeof sessionKey !== "string") {
    return undefined;
  }
  const index: number = sessionKey.lastIndexOf(SESSION_CHANNEL_MARKER);
  return index === -1 ? undefined : sessionKey.slice(index + SESSION_CHANNEL_MARKER.length);
}

function stripEnvelope(text: string): string {
  const afterMarker: string = text.includes(CURRENT_MESSAGE_MARKER)
    ? text.slice(text.indexOf(CURRENT_MESSAGE_MARKER) + CURRENT_MESSAGE_MARKER.length)
    : text;
  return afterMarker
    .replace(LEADING_WHITESPACE, "")
    .replace(ENVELOPE_TAG, "")
    .replace(SENDER_PREFIX, "")
    .replace(LEADING_WHITESPACE, "");
}

function readMentionGateConfig(
  event: AgentRunHookEvent,
  hookContext: AgentRunHookContext,
): MentionGateConfig | undefined {
  return (
    parseMentionGateConfig(pluginConfigFrom(event.context)) ??
    parseMentionGateConfig(hookContext.pluginConfig) ??
    parseMentionGateConfig(event.context)
  );
}

function pluginConfigFrom(context: unknown): unknown {
  return isRecord(context) ? context["pluginConfig"] : undefined;
}

function parseMentionGateConfig(value: unknown): MentionGateConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const nested: unknown = value["config"];
  return parseMentionGateFields(value) ?? parseMentionGateFields(nested);
}

function parseMentionGateFields(value: unknown): MentionGateConfig | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const botUserIds: unknown = value["botUserIds"];
  const botNames: unknown = value["botNames"];
  const channelIds: unknown = value["channelIds"];
  return isStringArray(botUserIds) && isStringArray(channelIds)
    ? {
        botUserIds,
        botNames: isStringArray(botNames) ? botNames : [],
        channelIds,
      }
    : undefined;
}

function firstString(values: unknown[]): string | undefined {
  return values.find(
    (value: unknown): value is string => typeof value === "string" && !isSilentUserMessage(value),
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown) => typeof entry === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
