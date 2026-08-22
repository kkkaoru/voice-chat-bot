// Runs with bun.

import { hashImageBytes, isCustomEmojiOnlyMessage } from "./custom-emoji.ts";
import { isDiscordVoiceTurn } from "./discord-voice-turn.ts";
import { extractXStatusUrls, normalizePbsMediaUrl } from "./expand-x-status.ts";

interface DiscordAttachment {
  id: string;
  filename: string;
  url: string;
  contentType?: string;
}

interface DiscordEmbed {
  imageUrl?: string;
  thumbnailUrl?: string;
}

interface DiscordChannelMessage {
  id: string;
  content: string;
  attachments: DiscordAttachment[];
  embeds?: DiscordEmbed[];
  isBot: boolean;
  referencedMessage?: DiscordChannelMessage;
  referencedMessageId?: string;
}

interface SelectedChannelImage {
  messageId: string;
  attachmentId: string;
  url: string;
  filename: string;
}

interface CachedImageDescription {
  imageHash: string;
  messageId: string;
  attachmentId: string;
  url: string;
  description: string;
}

interface ImageDescriptionCacheFile {
  descriptions: CachedImageDescription[];
}

interface ImageCacheKey {
  imageHash?: string;
  messageId?: string;
  attachmentId?: string;
  url?: string;
}

interface FetchChannelMessageInput {
  channelId: string;
  messageId: string;
}

interface LatestChannelImageDeps {
  readCache: () => Promise<string | undefined>;
  writeCache: (text: string) => Promise<void>;
  listChannelMessages: (channelId: string) => Promise<DiscordChannelMessage[]>;
  fetchImage: (url: string) => Promise<Uint8Array>;
  describeImage?: (bytes: Uint8Array) => Promise<string>;
  fetchChannelMessage?: (
    input: FetchChannelMessageInput,
  ) => Promise<DiscordChannelMessage | undefined>;
}

interface ExpandLatestChannelImageInput {
  prompt: string;
  channelId: string | undefined;
  messageProvider?: unknown;
  context?: unknown;
}

interface FormatLatestImageInput {
  messageId: string;
  attachmentId: string;
  url: string;
  imageHash?: string;
  description?: string;
}

interface ReadChannelIdInput {
  channelId?: unknown;
  sessionKey?: unknown;
  context?: unknown;
}

interface PromptForLatestChannelImageInput {
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  messages?: unknown;
}

const CURRENT_MESSAGE_MARKER: string = "[Current message - respond to this]";
const VOICE_JOIN_BRIEF_MARKER: string = "Voice join brief.";
const CHANNEL_PREFIX: string = "channel:";
const SESSION_CHANNEL_MARKER: string = ":channel:";
const USER_MENTION_TOKEN: RegExp = /<@!?\d+>/g;
const AT_NAME_TOKEN: RegExp = /@([^\s@]+)/g;
const LEADING_WHITESPACE: RegExp = /^[\s\u200b\ufeff]+/;
const IMAGE_WORD_PATTERN: RegExp =
  /(?:この)?(?:画像|写真|絵)|これ何|なにこれ|これなに|なんだこれ|これって何|これ見て|見てこれ|what(?:'s| is) this|this (?:image|picture|photo)/i;
const BARE_THIS_PATTERN: RegExp = /^(?:これ|それ|あれ)[?？!！。.\s]*$/;
const BARE_LOOK_PATTERN: RegExp = /^(?:見て|みて)[?？!！。.\s]*$/;
const INBOUND_IMAGE_PATTERN: RegExp =
  /media:\/\/|https?:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/attachments\//i;
const IMAGE_EXTENSION_PATTERN: RegExp = /\.(?:png|jpe?g|webp|gif|bmp)$/i;
const IMAGE_CONTENT_PREFIX: string = "image/";
const EMBED_IMAGE_FILENAME: string = "embed-image";
const NEVER_NO_REPLY_LINE: string =
  "Never output NO_REPLY. Always reply in character about this source even if it was described earlier.";

export type {
  CachedImageDescription,
  DiscordAttachment,
  DiscordChannelMessage,
  DiscordEmbed,
  ExpandLatestChannelImageInput,
  FetchChannelMessageInput,
  FormatLatestImageInput,
  ImageCacheKey,
  ImageDescriptionCacheFile,
  LatestChannelImageDeps,
  PromptForLatestChannelImageInput,
  ReadChannelIdInput,
  SelectedChannelImage,
};

export function currentMessageText(prompt: string): string {
  const index: number = prompt.lastIndexOf(CURRENT_MESSAGE_MARKER);
  return index === -1 ? prompt : prompt.slice(index + CURRENT_MESSAGE_MARKER.length);
}

export function promptForLatestChannelImage(input: PromptForLatestChannelImageInput): string {
  const fields: string[] = [input.prompt, input.body, input.text].filter(
    (value: unknown): value is string => typeof value === "string",
  );
  const marked: string | undefined = fields.find((value: string) =>
    value.includes(CURRENT_MESSAGE_MARKER),
  );
  return marked === undefined ? [...fields, ...messageContents(input.messages)].join("\n") : marked;
}

export function stripMessageMentions(text: string): string {
  return text
    .replace(USER_MENTION_TOKEN, " ")
    .replace(AT_NAME_TOKEN, " ")
    .replace(LEADING_WHITESPACE, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function currentMessageHasInboundImage(text: string): boolean {
  return INBOUND_IMAGE_PATTERN.test(text);
}

export function refersToLatestImage(text: string): boolean {
  const cleaned: string = stripMessageMentions(text);
  return (
    IMAGE_WORD_PATTERN.test(cleaned) ||
    BARE_THIS_PATTERN.test(cleaned) ||
    BARE_LOOK_PATTERN.test(cleaned)
  );
}

export function isBareMentionCue(text: string): boolean {
  return stripMessageMentions(text).length === 0;
}

export function shouldResolveLatestChannelImage(input: ExpandLatestChannelImageInput): boolean {
  if (normalizeChannelId(input.channelId) === undefined) {
    return false;
  }
  if (isDiscordVoiceTurn(input)) {
    return false;
  }
  const current: string = currentMessageText(input.prompt);
  if (current.includes(VOICE_JOIN_BRIEF_MARKER)) {
    return false;
  }
  return (
    !currentMessageHasInboundImage(current) &&
    !isCustomEmojiOnlyMessage(current) &&
    extractXStatusUrls(current).length === 0 &&
    (refersToLatestImage(current) || isBareMentionCue(current))
  );
}

export function isImageAttachment(attachment: DiscordAttachment): boolean {
  const contentType: string | undefined = attachment.contentType;
  return contentType === undefined
    ? IMAGE_EXTENSION_PATTERN.test(attachment.filename)
    : contentType.startsWith(IMAGE_CONTENT_PREFIX) ||
        IMAGE_EXTENSION_PATTERN.test(attachment.filename);
}

export function parseDiscordChannelMessages(value: unknown): DiscordChannelMessage[] {
  return Array.isArray(value) ? value.flatMap(parseDiscordChannelMessage) : [];
}

export function selectLatestChannelImage(
  messages: DiscordChannelMessage[],
  adjacentOnly: boolean,
): SelectedChannelImage | undefined {
  const newest: DiscordChannelMessage | undefined = messages[0];
  if (newest === undefined) {
    return undefined;
  }
  const fromCurrent: SelectedChannelImage | undefined = lastImageAttachment(newest);
  if (fromCurrent !== undefined) {
    return fromCurrent;
  }
  const fromReply: SelectedChannelImage | undefined = replyReferencedImage(newest, messages);
  if (fromReply !== undefined) {
    return fromReply;
  }
  if (hasReplyReference(newest)) {
    return undefined;
  }
  return adjacentOnly ? adjacentHumanImage(messages.slice(1)) : firstHumanImage(messages.slice(1));
}

export function parseImageDescriptionCache(text: string | undefined): ImageDescriptionCacheFile {
  return text === undefined ? emptyCache() : parseCacheJson(text);
}

export function serializeImageDescriptionCache(cache: ImageDescriptionCacheFile): string {
  return `${JSON.stringify({ descriptions: cache.descriptions.map(descriptionMetadata) }, null, 2)}\n`;
}

export function lookupCachedImageDescription(
  cache: ImageDescriptionCacheFile,
  key: ImageCacheKey,
): CachedImageDescription | undefined {
  return (
    findByHash(cache.descriptions, key.imageHash) ??
    findByAttachmentId(cache.descriptions, key.messageId, key.attachmentId) ??
    findByUrl(cache.descriptions, key.url)
  );
}

export function formatLatestChannelImageContext(input: FormatLatestImageInput): string {
  const hashLine: string[] = input.imageHash === undefined ? [] : [`hash=${input.imageHash}`];
  const description: string | undefined = input.description;
  return description === undefined || description.length === 0
    ? [
        "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.",
        `messageId=${input.messageId}`,
        `attachmentId=${input.attachmentId}`,
        `url=${input.url}`,
        ...hashLine,
        "Call the image tool on this URL before answering.",
        "Ignore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.",
        NEVER_NO_REPLY_LINE,
      ].join("\n")
    : [
        "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.",
        `messageId=${input.messageId}`,
        `attachmentId=${input.attachmentId}`,
        `url=${input.url}`,
        ...hashLine,
        `Description for this image hash only: ${description}`,
        "Do not call the image tool for this current image.",
        "Ignore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.",
        NEVER_NO_REPLY_LINE,
      ].join("\n");
}

export function readLatestImageChannelId(input: ReadChannelIdInput): string | undefined {
  return firstPresentString([
    normalizeChannelId(input.channelId),
    normalizeChannelId(channelIdFromRecord(input.context, "channelId")),
    channelIdFromSessionKey(input.sessionKey),
    channelIdFromSessionKey(channelIdFromRecord(input.context, "sessionKey")),
  ]);
}

export async function expandLatestChannelImagePrompt(
  input: ExpandLatestChannelImageInput,
  deps: LatestChannelImageDeps,
): Promise<{ appendContext: string } | undefined> {
  if (!shouldResolveLatestChannelImage(input) || input.channelId === undefined) {
    return undefined;
  }
  try {
    const channelId: string | undefined = normalizeChannelId(input.channelId);
    if (channelId === undefined) {
      return undefined;
    }
    const current: string = currentMessageText(input.prompt);
    const selected: SelectedChannelImage | undefined = selectLatestChannelImage(
      await hydrateReferencedMessage(await deps.listChannelMessages(channelId), channelId, deps),
      isBareMentionCue(current) && !refersToLatestImage(current),
    );
    return selected === undefined ? undefined : bindSelectedImage(selected, deps);
  } catch (error: unknown) {
    console.error("Failed to resolve latest Discord channel image", input.channelId, error);
    return undefined;
  }
}

function lastImageAttachment(
  message: DiscordChannelMessage | undefined,
): SelectedChannelImage | undefined {
  if (message === undefined) {
    return undefined;
  }
  const images: DiscordAttachment[] = message.attachments.filter(isImageAttachment);
  const last: DiscordAttachment | undefined = images[images.length - 1];
  return last === undefined
    ? undefined
    : {
        messageId: message.id,
        attachmentId: last.id,
        url: last.url,
        filename: last.filename,
      };
}

function replyReferencedImage(
  newest: DiscordChannelMessage,
  messages: DiscordChannelMessage[],
): SelectedChannelImage | undefined {
  return (
    lastImageAttachment(newest.referencedMessage) ??
    lastEmbedImage(newest.referencedMessage) ??
    lastImageAttachment(findMessage(messages, newest.referencedMessageId)) ??
    lastEmbedImage(findMessage(messages, newest.referencedMessageId))
  );
}

function lastEmbedImage(
  message: DiscordChannelMessage | undefined,
): SelectedChannelImage | undefined {
  if (message === undefined) {
    return undefined;
  }
  const embeds: DiscordEmbed[] | undefined = message.embeds;
  if (embeds === undefined) {
    return undefined;
  }
  const urls: string[] = embeds.flatMap(embedImageUrl);
  const last: string | undefined = urls[urls.length - 1];
  return last === undefined ? undefined : selectedEmbedImage(message, last);
}

function embedImageUrl(embed: DiscordEmbed): string[] {
  const raw: string | undefined = embed.imageUrl ?? embed.thumbnailUrl;
  return raw === undefined ? [] : [canonicalizeEmbedImageUrl(raw)];
}

function canonicalizeEmbedImageUrl(url: string): string {
  const normalized: string | undefined = normalizePbsMediaUrl(url);
  return normalized === undefined ? url : normalized;
}

function selectedEmbedImage(message: DiscordChannelMessage, url: string): SelectedChannelImage {
  const filename: string = filenameFromUrl(url);
  return {
    messageId: message.id,
    attachmentId: filename,
    url,
    filename,
  };
}

function filenameFromUrl(url: string): string {
  const path: string = url.split("?")[0] ?? url;
  const slash: number = path.lastIndexOf("/");
  const name: string = slash === -1 ? path : path.slice(slash + 1);
  return name.length === 0 ? EMBED_IMAGE_FILENAME : name;
}

function hasReplyReference(message: DiscordChannelMessage): boolean {
  return message.referencedMessage !== undefined || message.referencedMessageId !== undefined;
}

async function hydrateReferencedMessage(
  messages: DiscordChannelMessage[],
  channelId: string,
  deps: LatestChannelImageDeps,
): Promise<DiscordChannelMessage[]> {
  const newest: DiscordChannelMessage | undefined = messages[0];
  const referencedMessageId: string | undefined = newest?.referencedMessageId;
  const fetchChannelMessage:
    | ((input: FetchChannelMessageInput) => Promise<DiscordChannelMessage | undefined>)
    | undefined = deps.fetchChannelMessage;
  if (
    newest === undefined ||
    referencedMessageId === undefined ||
    replyReferencedImage(newest, messages) !== undefined ||
    fetchChannelMessage === undefined
  ) {
    return messages;
  }
  const fetched: DiscordChannelMessage | undefined = await fetchChannelMessage({
    channelId,
    messageId: referencedMessageId,
  });
  return fetched === undefined
    ? messages
    : [{ ...newest, referencedMessage: fetched }, ...messages.slice(1)];
}

function findMessage(
  messages: DiscordChannelMessage[],
  messageId: string | undefined,
): DiscordChannelMessage | undefined {
  return messageId === undefined
    ? undefined
    : messages.find((message: DiscordChannelMessage) => message.id === messageId);
}

function messageContents(messages: unknown): string[] {
  return Array.isArray(messages) ? messages.map(readHookMessageContent) : [];
}

function readHookMessageContent(message: unknown): string {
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

function firstHumanImage(messages: DiscordChannelMessage[]): SelectedChannelImage | undefined {
  const found: DiscordChannelMessage | undefined = messages.find(
    (message: DiscordChannelMessage) =>
      !message.isBot && lastImageAttachment(message) !== undefined,
  );
  return found === undefined ? undefined : lastImageAttachment(found);
}

function adjacentHumanImage(messages: DiscordChannelMessage[]): SelectedChannelImage | undefined {
  const previousHuman: DiscordChannelMessage | undefined = messages.find(
    (message: DiscordChannelMessage) => !message.isBot,
  );
  return previousHuman === undefined ? undefined : lastImageAttachment(previousHuman);
}

async function bindSelectedImage(
  selected: SelectedChannelImage,
  deps: LatestChannelImageDeps,
): Promise<{ appendContext: string }> {
  try {
    const bytes: Uint8Array = await deps.fetchImage(selected.url);
    const imageHash: string = hashImageBytes(bytes);
    const cache: ImageDescriptionCacheFile = parseImageDescriptionCache(await deps.readCache());
    const cached: CachedImageDescription | undefined = lookupCachedImageDescription(cache, {
      imageHash,
      messageId: selected.messageId,
      attachmentId: selected.attachmentId,
      url: selected.url,
    });
    return cached === undefined
      ? describeOrLink({ selected, imageHash, bytes, cache, deps })
      : {
          appendContext: formatLatestChannelImageContext({
            messageId: selected.messageId,
            attachmentId: selected.attachmentId,
            url: selected.url,
            imageHash,
            description: cached.description,
          }),
        };
  } catch (error: unknown) {
    console.error("Failed to fetch Discord image bytes", selected.url, error);
    return {
      appendContext: formatLatestChannelImageContext({
        messageId: selected.messageId,
        attachmentId: selected.attachmentId,
        url: selected.url,
      }),
    };
  }
}

async function describeOrLink(input: {
  selected: SelectedChannelImage;
  imageHash: string;
  bytes: Uint8Array;
  cache: ImageDescriptionCacheFile;
  deps: LatestChannelImageDeps;
}): Promise<{ appendContext: string }> {
  const describeImage: ((bytes: Uint8Array) => Promise<string>) | undefined =
    input.deps.describeImage;
  if (describeImage === undefined) {
    return {
      appendContext: formatLatestChannelImageContext({
        messageId: input.selected.messageId,
        attachmentId: input.selected.attachmentId,
        url: input.selected.url,
        imageHash: input.imageHash,
      }),
    };
  }
  try {
    const description: string = await describeImage(input.bytes);
    const entry: CachedImageDescription = {
      imageHash: input.imageHash,
      messageId: input.selected.messageId,
      attachmentId: input.selected.attachmentId,
      url: input.selected.url,
      description,
    };
    await persistIfChanged(input.cache, mergeDescription(input.cache, entry), input.deps);
    return {
      appendContext: formatLatestChannelImageContext({
        messageId: input.selected.messageId,
        attachmentId: input.selected.attachmentId,
        url: input.selected.url,
        imageHash: input.imageHash,
        description,
      }),
    };
  } catch (error: unknown) {
    console.error("Failed to describe Discord image", input.selected.url, error);
    return {
      appendContext: formatLatestChannelImageContext({
        messageId: input.selected.messageId,
        attachmentId: input.selected.attachmentId,
        url: input.selected.url,
        imageHash: input.imageHash,
      }),
    };
  }
}

function persistIfChanged(
  previous: ImageDescriptionCacheFile,
  next: ImageDescriptionCacheFile,
  deps: LatestChannelImageDeps,
): Promise<void> {
  const serialized: string = serializeImageDescriptionCache(next);
  return serialized === serializeImageDescriptionCache(previous)
    ? Promise.resolve()
    : deps.writeCache(serialized);
}

function mergeDescription(
  cache: ImageDescriptionCacheFile,
  entry: CachedImageDescription,
): ImageDescriptionCacheFile {
  return {
    descriptions: [
      ...cache.descriptions.filter(
        (previous: CachedImageDescription) => previous.imageHash !== entry.imageHash,
      ),
      entry,
    ],
  };
}

function emptyCache(): ImageDescriptionCacheFile {
  return { descriptions: [] };
}

function parseCacheJson(text: string): ImageDescriptionCacheFile {
  const parsed: unknown = JSON.parse(text);
  return isRecord(parsed)
    ? { descriptions: parseDescriptions(parsed["descriptions"]) }
    : emptyCache();
}

function parseDescriptions(value: unknown): CachedImageDescription[] {
  return Array.isArray(value) ? value.flatMap(parseDescription) : [];
}

function parseDescription(value: unknown): CachedImageDescription[] {
  if (!isRecord(value)) {
    return [];
  }
  const imageHash: unknown = value["imageHash"];
  const messageId: unknown = value["messageId"];
  const attachmentId: unknown = value["attachmentId"];
  const url: unknown = value["url"];
  const description: unknown = value["description"];
  return typeof imageHash === "string" &&
    typeof messageId === "string" &&
    typeof attachmentId === "string" &&
    typeof url === "string" &&
    typeof description === "string" &&
    imageHash.length > 0 &&
    messageId.length > 0 &&
    attachmentId.length > 0 &&
    url.length > 0 &&
    description.length > 0
    ? [{ imageHash, messageId, attachmentId, url, description }]
    : [];
}

function descriptionMetadata(entry: CachedImageDescription): CachedImageDescription {
  return {
    imageHash: entry.imageHash,
    messageId: entry.messageId,
    attachmentId: entry.attachmentId,
    url: entry.url,
    description: entry.description,
  };
}

function findByHash(
  descriptions: CachedImageDescription[],
  imageHash: string | undefined,
): CachedImageDescription | undefined {
  return imageHash === undefined
    ? undefined
    : descriptions.find((entry: CachedImageDescription) => entry.imageHash === imageHash);
}

function findByAttachmentId(
  descriptions: CachedImageDescription[],
  messageId: string | undefined,
  attachmentId: string | undefined,
): CachedImageDescription | undefined {
  return messageId === undefined || attachmentId === undefined
    ? undefined
    : descriptions.find(
        (entry: CachedImageDescription) =>
          entry.messageId === messageId && entry.attachmentId === attachmentId,
      );
}

function findByUrl(
  descriptions: CachedImageDescription[],
  url: string | undefined,
): CachedImageDescription | undefined {
  return url === undefined
    ? undefined
    : descriptions.find((entry: CachedImageDescription) => entry.url === url);
}

function parseDiscordChannelMessage(value: unknown): DiscordChannelMessage[] {
  if (!isRecord(value)) {
    return [];
  }
  const id: unknown = value["id"];
  const content: unknown = value["content"];
  const author: unknown = value["author"];
  if (typeof id !== "string" || id.length === 0) {
    return [];
  }
  const referenced: DiscordChannelMessage | undefined = parseDiscordChannelMessage(
    value["referenced_message"],
  )[0];
  const referencedMessageId: string | undefined = referencedMessageIdFrom(value);
  const embeds: DiscordEmbed[] = parseEmbeds(value["embeds"]);
  return [
    {
      id,
      content: typeof content === "string" ? content : "",
      attachments: parseAttachments(value["attachments"]),
      isBot: isRecord(author) && author["bot"] === true,
      ...(embeds.length === 0 ? {} : { embeds }),
      ...(referenced === undefined ? {} : { referencedMessage: referenced }),
      ...(referencedMessageId === undefined ? {} : { referencedMessageId }),
    },
  ];
}

function referencedMessageIdFrom(value: Record<string, unknown>): string | undefined {
  const referenced: unknown = value["message_reference"];
  if (!isRecord(referenced)) {
    return undefined;
  }
  const messageId: unknown = referenced["message_id"];
  return typeof messageId === "string" && messageId.length > 0 ? messageId : undefined;
}

function parseAttachments(value: unknown): DiscordAttachment[] {
  return Array.isArray(value) ? value.flatMap(parseAttachment) : [];
}

function parseEmbeds(value: unknown): DiscordEmbed[] {
  return Array.isArray(value) ? value.flatMap(parseEmbed) : [];
}

function parseEmbed(value: unknown): DiscordEmbed[] {
  if (!isRecord(value)) {
    return [];
  }
  const imageUrl: string | undefined = nestedUrl(value["image"]);
  const thumbnailUrl: string | undefined = nestedUrl(value["thumbnail"]);
  return imageUrl === undefined && thumbnailUrl === undefined
    ? []
    : [
        {
          ...(imageUrl === undefined ? {} : { imageUrl }),
          ...(thumbnailUrl === undefined ? {} : { thumbnailUrl }),
        },
      ];
}

function nestedUrl(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const url: unknown = value["url"];
  return typeof url === "string" && url.length > 0 ? url : undefined;
}

function parseAttachment(value: unknown): DiscordAttachment[] {
  if (!isRecord(value)) {
    return [];
  }
  const id: unknown = value["id"];
  const filename: unknown = value["filename"];
  const url: unknown = value["url"];
  const contentType: unknown = value["content_type"];
  return typeof id === "string" &&
    typeof filename === "string" &&
    typeof url === "string" &&
    id.length > 0 &&
    filename.length > 0 &&
    url.length > 0
    ? [
        {
          id,
          filename,
          url,
          ...(typeof contentType === "string" && contentType.length > 0 ? { contentType } : {}),
        },
      ]
    : [];
}

function normalizeChannelId(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  if (value.startsWith(CHANNEL_PREFIX)) {
    return presentString(value.slice(CHANNEL_PREFIX.length));
  }
  const index: number = value.lastIndexOf(SESSION_CHANNEL_MARKER);
  return index === -1 ? value : presentString(value.slice(index + SESSION_CHANNEL_MARKER.length));
}

function channelIdFromSessionKey(sessionKey: unknown): string | undefined {
  if (typeof sessionKey !== "string" || sessionKey.length === 0) {
    return undefined;
  }
  if (sessionKey.startsWith(CHANNEL_PREFIX)) {
    return presentString(sessionKey.slice(CHANNEL_PREFIX.length));
  }
  const index: number = sessionKey.lastIndexOf(SESSION_CHANNEL_MARKER);
  return index === -1
    ? undefined
    : presentString(sessionKey.slice(index + SESSION_CHANNEL_MARKER.length));
}

function presentString(value: string): string | undefined {
  return value.length === 0 ? undefined : value;
}

function channelIdFromRecord(context: unknown, key: string): unknown {
  return isRecord(context) ? context[key] : undefined;
}

function firstPresentString(values: unknown[]): string | undefined {
  const found: unknown = values.find(
    (value: unknown) => typeof value === "string" && value.length > 0,
  );
  return typeof found === "string" ? found : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
