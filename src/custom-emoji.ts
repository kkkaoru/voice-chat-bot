// Runs with bun.

import { createHash } from "node:crypto";

interface CustomEmojiRef {
  name: string;
  id: string;
  animated: boolean;
}

interface CachedEmojiDescription {
  name: string;
  id: string;
  animated: boolean;
  imageHash: string;
  description: string;
}

interface CustomEmojiCacheFile {
  catalog: CustomEmojiRef[];
  descriptions: CachedEmojiDescription[];
}

interface CustomEmojiDeps {
  readCache: () => Promise<string | undefined>;
  writeCache: (text: string) => Promise<void>;
  fetchImage: (url: string) => Promise<Uint8Array>;
  describeImage: (input: DescribeEmojiImageInput) => Promise<string>;
  listGuildEmojis: (guildId: string) => Promise<CustomEmojiRef[]>;
}

interface DescribeEmojiImageInput {
  name: string;
  bytes: Uint8Array;
}

interface ExpandCustomEmojiInput {
  prompt: string;
  guildIds: string[];
}

interface RewriteOutboundCustomEmojiInput {
  text: string;
  guildIds: string[];
  cacheText: string | undefined;
}

interface CustomEmojiCatalogDeps {
  listGuildEmojis: (guildId: string) => Promise<CustomEmojiRef[]>;
  writeCache: (text: string) => Promise<void>;
}

interface ShortNameMarkupInput {
  matched: string;
  name: string;
  byName: Map<string, CustomEmojiRef>;
}

const CUSTOM_EMOJI_PATTERN: RegExp = /<(a?):([A-Za-z0-9_]+):(\d+)>/g;
const SHORT_CUSTOM_EMOJI_PATTERN: RegExp = /(?<![<a]):([A-Za-z0-9_]+):(?!\d)/g;
const EMOJI_ONLY_PATTERN: RegExp = /^(?:\s*<a?:[A-Za-z0-9_]+:\d+>\s*)+$/;
const STATIC_CDN_SUFFIX: string = ".png";
const ANIMATED_CDN_SUFFIX: string = ".gif";
const CDN_PREFIX: string = "https://cdn.discordapp.com/emojis/";
const HASH_ALGORITHM: string = "sha256";

export type {
  CachedEmojiDescription,
  CustomEmojiCacheFile,
  CustomEmojiCatalogDeps,
  CustomEmojiDeps,
  CustomEmojiRef,
  DescribeEmojiImageInput,
  ExpandCustomEmojiInput,
  RewriteOutboundCustomEmojiInput,
};

export function parseCustomEmojis(text: string): CustomEmojiRef[] {
  return uniqueEmojis(
    [...text.matchAll(CUSTOM_EMOJI_PATTERN)].map((match: string[]) => ({
      name: match[2] ?? "",
      id: match[3] ?? "",
      animated: match[1] === "a",
    })),
  ).filter((emoji: CustomEmojiRef) => emoji.name.length > 0 && emoji.id.length > 0);
}

export function isCustomEmojiOnlyMessage(text: string): boolean {
  return parseCustomEmojis(text).length > 0 && EMOJI_ONLY_PATTERN.test(text);
}

export function customEmojiMarkup(emoji: CustomEmojiRef): string {
  return emoji.animated ? `<a:${emoji.name}:${emoji.id}>` : `<:${emoji.name}:${emoji.id}>`;
}

export function customEmojiCdnUrl(emoji: CustomEmojiRef): string {
  return `${CDN_PREFIX}${emoji.id}${emoji.animated ? ANIMATED_CDN_SUFFIX : STATIC_CDN_SUFFIX}`;
}

export function hashImageBytes(bytes: Uint8Array): string {
  return createHash(HASH_ALGORITHM).update(bytes).digest("hex");
}

export function parseCustomEmojiCache(text: string | undefined): CustomEmojiCacheFile {
  return text === undefined ? emptyCache() : parseCacheJson(text);
}

export function rewriteShortCustomEmojis(text: string, catalog: CustomEmojiRef[]): string {
  return catalog.length === 0 ? text : replaceShortCustomEmojis(text, catalog);
}

export function rewriteOutboundCustomEmojis(text: string, cacheText: string | undefined): string {
  return rewriteShortCustomEmojis(text, parseCustomEmojiCache(cacheText).catalog);
}

export async function rewriteOutboundCustomEmojiMessage(
  input: RewriteOutboundCustomEmojiInput,
  deps: CustomEmojiCatalogDeps,
): Promise<string> {
  const cache: CustomEmojiCacheFile = parseCustomEmojiCache(input.cacheText);
  const catalog: CustomEmojiRef[] = await resolveCatalog(
    input.guildIds,
    cache,
    deps.listGuildEmojis,
  );
  await persistIfChanged(cache, { catalog, descriptions: cache.descriptions }, deps.writeCache);
  return rewriteShortCustomEmojis(input.text, catalog);
}

export function serializeCustomEmojiCache(cache: CustomEmojiCacheFile): string {
  return `${JSON.stringify(metadataOnly(cache), null, 2)}\n`;
}

export function lookupCachedDescription(
  cache: CustomEmojiCacheFile,
  emoji: CustomEmojiRef,
  imageHash: string,
): CachedEmojiDescription | undefined {
  return cache.descriptions.find(
    (entry: CachedEmojiDescription) => entry.name === emoji.name && entry.imageHash === imageHash,
  );
}

export function formatCustomEmojiContext(input: {
  inbound: CachedEmojiDescription[];
  catalog: CustomEmojiRef[];
  emojiOnly: boolean;
}): string {
  return [...inboundLines(input.inbound, input.emojiOnly), ...catalogLines(input.catalog)].join(
    "\n",
  );
}

export async function expandCustomEmojiPrompt(
  input: ExpandCustomEmojiInput,
  deps: CustomEmojiDeps,
): Promise<{ appendContext: string } | undefined> {
  const inbound: CustomEmojiRef[] = parseCustomEmojis(input.prompt);
  const cache: CustomEmojiCacheFile = parseCustomEmojiCache(await deps.readCache());
  const catalog: CustomEmojiRef[] = await resolveCatalog(
    input.guildIds,
    cache,
    deps.listGuildEmojis,
  );
  const described: CachedEmojiDescription[] = await describeInbound(inbound, cache, deps);
  const next: CustomEmojiCacheFile = {
    catalog,
    descriptions: mergeDescriptions(cache.descriptions, described),
  };
  await persistIfChanged(cache, next, deps.writeCache);
  const context: string = formatCustomEmojiContext({
    inbound: described,
    catalog,
    emojiOnly: isCustomEmojiOnlyMessage(input.prompt),
  });
  return context.length === 0 ? undefined : { appendContext: context };
}

function emptyCache(): CustomEmojiCacheFile {
  return { catalog: [], descriptions: [] };
}

function parseCacheJson(text: string): CustomEmojiCacheFile {
  const parsed: unknown = JSON.parse(text);
  return isRecord(parsed)
    ? {
        catalog: parseEmojiRefs(parsed["catalog"]),
        descriptions: parseDescriptions(parsed["descriptions"]),
      }
    : emptyCache();
}

function metadataOnly(cache: CustomEmojiCacheFile): CustomEmojiCacheFile {
  return {
    catalog: cache.catalog.map(emojiMetadata),
    descriptions: cache.descriptions.map(descriptionMetadata),
  };
}

function emojiMetadata(emoji: CustomEmojiRef): CustomEmojiRef {
  return { name: emoji.name, id: emoji.id, animated: emoji.animated };
}

function descriptionMetadata(entry: CachedEmojiDescription): CachedEmojiDescription {
  return {
    name: entry.name,
    id: entry.id,
    animated: entry.animated,
    imageHash: entry.imageHash,
    description: entry.description,
  };
}

function parseEmojiRefs(value: unknown): CustomEmojiRef[] {
  return Array.isArray(value) ? value.flatMap(parseEmojiRef) : [];
}

function parseDescriptions(value: unknown): CachedEmojiDescription[] {
  return Array.isArray(value) ? value.flatMap(parseDescription) : [];
}

function parseEmojiRef(value: unknown): CustomEmojiRef[] {
  if (!isRecord(value)) {
    return [];
  }
  const name: unknown = value["name"];
  const id: unknown = value["id"];
  const animated: unknown = value["animated"];
  return typeof name === "string" &&
    typeof id === "string" &&
    typeof animated === "boolean" &&
    name.length > 0 &&
    id.length > 0
    ? [{ name, id, animated }]
    : [];
}

function parseDescription(value: unknown): CachedEmojiDescription[] {
  if (!isRecord(value)) {
    return [];
  }
  const name: unknown = value["name"];
  const id: unknown = value["id"];
  const animated: unknown = value["animated"];
  const imageHash: unknown = value["imageHash"];
  const description: unknown = value["description"];
  return typeof name === "string" &&
    typeof id === "string" &&
    typeof animated === "boolean" &&
    typeof imageHash === "string" &&
    typeof description === "string" &&
    name.length > 0 &&
    id.length > 0 &&
    imageHash.length > 0 &&
    description.length > 0
    ? [{ name, id, animated, imageHash, description }]
    : [];
}

function uniqueEmojis(emojis: CustomEmojiRef[]): CustomEmojiRef[] {
  return [...new Map(emojis.map((emoji: CustomEmojiRef) => [emoji.id, emoji])).values()];
}

function inboundLines(inbound: CachedEmojiDescription[], emojiOnly: boolean): string[] {
  return inbound.length === 0
    ? []
    : [
        "Custom emoji in the current Discord message. These are images already described below. Do not call the image tool for them.",
        ...inbound.map(formatDescribedEmoji),
        ...(emojiOnly
          ? ["The user sent only custom emoji. Reply in character to what the image shows."]
          : []),
      ];
}

function catalogLines(catalog: CustomEmojiRef[]): string[] {
  return catalog.length === 0
    ? []
    : [
        "Sendable Discord custom emojis. Write only <:name:id> or <a:name:id> when it clearly fits the moment. Do not write :name:. Do not use them by default.",
        ...catalog.map(
          (emoji: CustomEmojiRef) => `name=${emoji.name} markup=${customEmojiMarkup(emoji)}`,
        ),
      ];
}

function formatDescribedEmoji(entry: CachedEmojiDescription): string {
  return `:${entry.name}: ${customEmojiMarkup(entry)} hash=${entry.imageHash} ${entry.description}`;
}

function replaceShortCustomEmojis(text: string, catalog: CustomEmojiRef[]): string {
  const byName: Map<string, CustomEmojiRef> = catalogByName(catalog);
  return text.replace(SHORT_CUSTOM_EMOJI_PATTERN, (matched: string, name: string): string =>
    markupForShortName({ matched, name, byName }),
  );
}

function catalogByName(catalog: CustomEmojiRef[]): Map<string, CustomEmojiRef> {
  return catalog.reduce(
    (byName: Map<string, CustomEmojiRef>, emoji: CustomEmojiRef) =>
      byName.set(emoji.name, preferredCatalogEmoji(byName.get(emoji.name), emoji)),
    new Map<string, CustomEmojiRef>(),
  );
}

function preferredCatalogEmoji(
  current: CustomEmojiRef | undefined,
  next: CustomEmojiRef,
): CustomEmojiRef {
  return shouldKeepCurrentCatalogEmoji(current, next) ? current : next;
}

function shouldKeepCurrentCatalogEmoji(
  current: CustomEmojiRef | undefined,
  next: CustomEmojiRef,
): current is CustomEmojiRef {
  return current !== undefined && (current.animated || !next.animated);
}

function markupForShortName(input: ShortNameMarkupInput): string {
  const emoji: CustomEmojiRef | undefined = input.byName.get(input.name);
  return emoji === undefined ? input.matched : customEmojiMarkup(emoji);
}

async function resolveCatalog(
  guildIds: string[],
  cache: CustomEmojiCacheFile,
  listGuildEmojis: (guildId: string) => Promise<CustomEmojiRef[]>,
): Promise<CustomEmojiRef[]> {
  return guildIds.length > 0 && cache.catalog.length === 0
    ? uniqueEmojis(
        (await Promise.all(guildIds.map((guildId: string) => listGuildEmojis(guildId)))).flat(),
      )
    : cache.catalog;
}

async function describeInbound(
  inbound: CustomEmojiRef[],
  cache: CustomEmojiCacheFile,
  deps: CustomEmojiDeps,
): Promise<CachedEmojiDescription[]> {
  return (
    await Promise.all(inbound.map((emoji: CustomEmojiRef) => describeOne(emoji, cache, deps)))
  ).flat();
}

async function describeOne(
  emoji: CustomEmojiRef,
  cache: CustomEmojiCacheFile,
  deps: CustomEmojiDeps,
): Promise<CachedEmojiDescription[]> {
  try {
    const bytes: Uint8Array = await deps.fetchImage(customEmojiCdnUrl(emoji));
    const imageHash: string = hashImageBytes(bytes);
    const cached: CachedEmojiDescription | undefined = lookupCachedDescription(
      cache,
      emoji,
      imageHash,
    );
    return [
      cached === undefined
        ? {
            name: emoji.name,
            id: emoji.id,
            animated: emoji.animated,
            imageHash,
            description: await deps.describeImage({ name: emoji.name, bytes }),
          }
        : cached,
    ];
  } catch (error: unknown) {
    console.error("Failed to analyze Discord custom emoji", emoji.name, emoji.id, error);
    return [];
  }
}

async function persistIfChanged(
  previous: CustomEmojiCacheFile,
  next: CustomEmojiCacheFile,
  writeCache: (text: string) => Promise<void>,
): Promise<void> {
  const serialized: string = serializeCustomEmojiCache(next);
  if (serialized !== serializeCustomEmojiCache(previous)) {
    await writeCache(serialized);
  }
}

function mergeDescriptions(
  previous: CachedEmojiDescription[],
  inbound: CachedEmojiDescription[],
): CachedEmojiDescription[] {
  return [
    ...previous.filter(
      (entry: CachedEmojiDescription) =>
        !inbound.some(
          (next: CachedEmojiDescription) =>
            next.name === entry.name && next.imageHash === entry.imageHash,
        ),
    ),
    ...inbound,
  ];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
