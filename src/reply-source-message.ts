// Runs with bun.

import { isDiscordVoiceTurn } from "./discord-voice-turn.ts";
import { loadXStatusContext, normalizePbsMediaUrl } from "./expand-x-status.ts";
import {
  currentMessageText,
  promptForLatestChannelImage,
  readLatestImageChannelId,
  type FetchChannelMessageInput,
  type PromptForLatestChannelImageInput,
  type ReadChannelIdInput,
} from "./latest-channel-image.ts";

interface ReplySourceAttachment {
  id: string;
  filename: string;
  url: string;
}

interface ReplySourceEmbed {
  title?: string;
  description?: string;
  url?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
}

interface ReplySourceMessage {
  messageId: string;
  authorId: string;
  isBot: boolean;
  content: string;
  attachments: ReplySourceAttachment[];
  embeds: ReplySourceEmbed[];
}

interface DiscordReplyScan {
  id: string;
  referencedMessageId?: string;
  referencedChannelId?: string;
  referencedMessage?: ReplySourceMessage;
}

interface ReplyReference {
  messageId: string;
  channelId?: string;
  referencedMessage?: ReplySourceMessage;
}

interface ReplySourceDeps {
  listChannelMessages: (channelId: string) => Promise<DiscordReplyScan[]>;
  fetchChannelMessage: (input: FetchChannelMessageInput) => Promise<ReplySourceMessage | undefined>;
  fetchXStatusHtml?: (url: string) => Promise<string>;
}

interface ExpandReplySourceInput {
  prompt: string;
  channelId: string | undefined;
  messageProvider?: unknown;
  context?: unknown;
}

const VOICE_JOIN_BRIEF_MARKER: string = "Voice join brief.";
const NEVER_NO_REPLY_LINE: string =
  "Never output NO_REPLY. Always reply in character about this source even if it was described earlier.";

export type {
  DiscordReplyScan,
  ExpandReplySourceInput,
  FetchChannelMessageInput,
  ReplySourceAttachment,
  ReplySourceDeps,
  ReplySourceEmbed,
  ReplySourceMessage,
};

export function readReplySourceChannelId(input: ReadChannelIdInput): string | undefined {
  return readLatestImageChannelId(input);
}

export function promptForReplySource(input: PromptForLatestChannelImageInput): string {
  return promptForLatestChannelImage({
    prompt: input.prompt,
    body: input.body,
    text: input.text,
  });
}

export function shouldResolveReplySource(input: ExpandReplySourceInput): boolean {
  return (
    readReplySourceChannelId({ channelId: input.channelId }) !== undefined &&
    !isDiscordVoiceTurn(input) &&
    !currentMessageText(input.prompt).includes(VOICE_JOIN_BRIEF_MARKER)
  );
}

export function parseDiscordReplyScans(value: unknown): DiscordReplyScan[] {
  return Array.isArray(value) ? value.flatMap(parseDiscordReplyScan) : [];
}

export function parseReplySourceMessage(value: unknown): ReplySourceMessage | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id: unknown = value["id"];
  const content: unknown = value["content"];
  const author: unknown = value["author"];
  if (typeof id !== "string" || id.length === 0 || !isRecord(author)) {
    return undefined;
  }
  const authorId: unknown = author["id"];
  if (typeof authorId !== "string" || authorId.length === 0) {
    return undefined;
  }
  return {
    messageId: id,
    authorId,
    isBot: author["bot"] === true,
    content: typeof content === "string" ? content : "",
    attachments: parseAttachments(value["attachments"]),
    embeds: parseEmbeds(value["embeds"]),
  };
}

export function formatReplySourceContext(source: ReplySourceMessage): string {
  return [
    "Discord reply target for this turn. The current user message is a reply to this message.",
    `messageId=${source.messageId}`,
    `authorId=${source.authorId}`,
    `isBot=${source.isBot ? "true" : "false"}`,
    `content=${source.content}`,
    formatAttachments(source.attachments),
    formatEmbeds(source.embeds),
    "Treat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.",
    NEVER_NO_REPLY_LINE,
  ].join("\n");
}

export async function expandReplySourcePrompt(
  input: ExpandReplySourceInput,
  deps: ReplySourceDeps,
): Promise<{ appendContext: string } | undefined> {
  const channelId: string | undefined = readReplySourceChannelId({ channelId: input.channelId });
  if (!shouldResolveReplySource(input) || channelId === undefined) {
    return undefined;
  }
  try {
    const source: ReplySourceMessage | undefined = await resolveReplySource(
      await deps.listChannelMessages(channelId),
      channelId,
      deps,
    );
    return source === undefined
      ? undefined
      : formatExpandedReplySource(source, deps.fetchXStatusHtml);
  } catch (error: unknown) {
    console.error("Failed to resolve Discord reply source message", channelId, error);
    return undefined;
  }
}

async function formatExpandedReplySource(
  source: ReplySourceMessage,
  fetchXStatusHtml: ((url: string) => Promise<string>) | undefined,
): Promise<{ appendContext: string }> {
  const replyContext: string = formatReplySourceContext(source);
  const xContext: string | undefined = await maybeLoadReplyXStatus(source, fetchXStatusHtml);
  return { appendContext: joinReplyContexts(replyContext, xContext) };
}

async function maybeLoadReplyXStatus(
  source: ReplySourceMessage,
  fetchXStatusHtml: ((url: string) => Promise<string>) | undefined,
): Promise<string | undefined> {
  return fetchXStatusHtml === undefined
    ? undefined
    : loadXStatusContext(replyXStatusText(source), fetchXStatusHtml);
}

function replyXStatusText(source: ReplySourceMessage): string {
  return [source.content, ...source.embeds.flatMap(embedStatusUrl)].join("\n");
}

function embedStatusUrl(embed: ReplySourceEmbed): string[] {
  return embed.url === undefined ? [] : [embed.url];
}

function joinReplyContexts(replyContext: string, xContext: string | undefined): string {
  return xContext === undefined ? replyContext : `${replyContext}\n${xContext}`;
}

function parseDiscordReplyScan(value: unknown): DiscordReplyScan[] {
  if (!isRecord(value)) {
    return [];
  }
  const id: unknown = value["id"];
  if (typeof id !== "string" || id.length === 0) {
    return [];
  }
  const referencedMessage: ReplySourceMessage | undefined = parseReplySourceMessage(
    value["referenced_message"],
  );
  const reference: ReplyReference | undefined = parseMessageReference(value["message_reference"]);
  return [
    {
      id,
      ...(referencedMessage === undefined ? {} : { referencedMessage }),
      ...(reference === undefined
        ? {}
        : {
            referencedMessageId: reference.messageId,
            ...(reference.channelId === undefined
              ? {}
              : { referencedChannelId: reference.channelId }),
          }),
    },
  ];
}

function parseMessageReference(value: unknown): ReplyReference | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const messageId: unknown = value["message_id"];
  if (typeof messageId !== "string" || messageId.length === 0) {
    return undefined;
  }
  const channelId: unknown = value["channel_id"];
  return {
    messageId,
    ...(typeof channelId === "string" && channelId.length > 0 ? { channelId } : {}),
  };
}

async function resolveReplySource(
  messages: DiscordReplyScan[],
  channelId: string,
  deps: ReplySourceDeps,
): Promise<ReplySourceMessage | undefined> {
  const newest: DiscordReplyScan | undefined = messages[0];
  if (newest === undefined) {
    return undefined;
  }
  const reference: ReplyReference | undefined = replyReferenceFrom(newest);
  if (reference === undefined) {
    return undefined;
  }
  if (reference.channelId !== undefined && reference.channelId !== channelId) {
    return undefined;
  }
  const source: ReplySourceMessage | undefined =
    completeReplySource(reference.referencedMessage) ??
    (await fetchReplySource(channelId, reference.messageId, deps));
  return source;
}

async function fetchReplySource(
  channelId: string,
  messageId: string,
  deps: ReplySourceDeps,
): Promise<ReplySourceMessage | undefined> {
  const fetched: ReplySourceMessage | undefined = await deps.fetchChannelMessage({
    channelId,
    messageId,
  });
  if (fetched === undefined) {
    console.error("Failed to fetch Discord reply source message", channelId, messageId);
  }
  return fetched;
}

function replyReferenceFrom(scan: DiscordReplyScan): ReplyReference | undefined {
  const messageId: string | undefined =
    scan.referencedMessageId ?? scan.referencedMessage?.messageId;
  if (messageId === undefined) {
    return undefined;
  }
  return {
    messageId,
    ...(scan.referencedChannelId === undefined ? {} : { channelId: scan.referencedChannelId }),
    ...(scan.referencedMessage === undefined ? {} : { referencedMessage: scan.referencedMessage }),
  };
}

function completeReplySource(
  source: ReplySourceMessage | undefined,
): ReplySourceMessage | undefined {
  return source === undefined || source.authorId.length === 0 ? undefined : source;
}

function parseAttachments(value: unknown): ReplySourceAttachment[] {
  return Array.isArray(value) ? value.flatMap(parseAttachment) : [];
}

function parseAttachment(value: unknown): ReplySourceAttachment[] {
  if (!isRecord(value)) {
    return [];
  }
  const id: unknown = value["id"];
  const filename: unknown = value["filename"];
  const url: unknown = value["url"];
  return typeof id === "string" &&
    typeof filename === "string" &&
    typeof url === "string" &&
    id.length > 0 &&
    filename.length > 0 &&
    url.length > 0
    ? [{ id, filename, url }]
    : [];
}

function parseEmbeds(value: unknown): ReplySourceEmbed[] {
  return Array.isArray(value) ? value.flatMap(parseEmbed) : [];
}

function parseEmbed(value: unknown): ReplySourceEmbed[] {
  if (!isRecord(value)) {
    return [];
  }
  const title: string | undefined = presentString(value["title"]);
  const description: string | undefined = presentString(value["description"]);
  const url: string | undefined = presentString(value["url"]);
  const imageUrl: string | undefined = nestedUrl(value["image"]);
  const thumbnailUrl: string | undefined = nestedUrl(value["thumbnail"]);
  return title === undefined &&
    description === undefined &&
    url === undefined &&
    imageUrl === undefined &&
    thumbnailUrl === undefined
    ? []
    : [
        {
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
          ...(url === undefined ? {} : { url }),
          ...(imageUrl === undefined ? {} : { imageUrl }),
          ...(thumbnailUrl === undefined ? {} : { thumbnailUrl }),
        },
      ];
}

function formatAttachments(attachments: ReplySourceAttachment[]): string {
  return attachments.length === 0
    ? "attachments: none"
    : ["attachments:", ...attachments.map(formatAttachment)].join("\n");
}

function formatAttachment(attachment: ReplySourceAttachment): string {
  return `- id=${attachment.id} filename=${attachment.filename} url=${attachment.url}`;
}

function formatEmbeds(embeds: ReplySourceEmbed[]): string {
  return embeds.length === 0 ? "embeds: none" : ["embeds:", ...embeds.map(formatEmbed)].join("\n");
}

function formatEmbed(embed: ReplySourceEmbed): string {
  return embedFieldLines(embed).map(formatEmbedLine).join("\n");
}

function formatEmbedLine(line: string, index: number): string {
  return index === 0 ? `- ${line}` : `  ${line}`;
}

function embedFieldLines(embed: ReplySourceEmbed): string[] {
  return [
    presentField("title", embed.title),
    presentField("description", embed.description),
    presentField("url", embed.url),
    presentField("image.url", canonicalMediaUrl(embed.imageUrl)),
    presentField("thumbnail.url", canonicalMediaUrl(embed.thumbnailUrl)),
  ].filter((line: string | undefined): line is string => line !== undefined);
}

function canonicalMediaUrl(url: string | undefined): string | undefined {
  if (url === undefined) {
    return undefined;
  }
  const normalized: string | undefined = normalizePbsMediaUrl(url);
  return normalized === undefined ? url : normalized;
}

function presentField(name: string, value: string | undefined): string | undefined {
  return value === undefined ? undefined : `${name}=${value}`;
}

function nestedUrl(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  return presentString(value["url"]);
}

function presentString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
