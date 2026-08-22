// Runs with bun.

import { isRecord } from "./json-guard.ts";

interface MentionPerson {
  userId: string;
  names: string[];
}

interface MentionMemberUser {
  id: string;
  username: string | undefined;
  global_name: string | undefined;
}

interface MentionMember {
  user: MentionMemberUser | undefined;
  nick: string | undefined;
}

interface MentionCacheFile {
  people: MentionPerson[];
}

interface OutboundMentionDeps {
  listGuildMembers: (guildId: string) => Promise<MentionPerson[]>;
  writeCache: (text: string) => Promise<void>;
}

interface RewriteOutboundMentionMessageInput {
  text: string;
  guildIds: string[];
  aliases: Record<string, string>;
  cacheText: string | undefined;
}

const DISCORD_MENTION_OPEN: string = "<@";
const DISCORD_MENTION_CLOSE: string = ">";
const EVERYONE_NAME: string = "everyone";
const HERE_NAME: string = "here";
const CACHE_INDENT: number = 2;
const REGEXP_SPECIAL: RegExp = /[.*+?^${}()|[\]\\]/g;
const REGEXP_ESCAPE: string = "\\$&";

export type {
  MentionCacheFile,
  MentionMember,
  MentionMemberUser,
  MentionPerson,
  OutboundMentionDeps,
  RewriteOutboundMentionMessageInput,
};

export function parseGuildMembers(value: unknown): MentionPerson[] {
  return Array.isArray(value) ? value.flatMap(parseGuildMember) : [];
}

export function peopleFromAliases(aliases: Record<string, string>): MentionPerson[] {
  return Object.entries(aliases).flatMap(([handle, userId]: [string, string]) =>
    handle.length === 0 || userId.length === 0 ? [] : [{ userId, names: [handle] }],
  );
}

export function mergeMentionPeople(...groups: MentionPerson[][]): MentionPerson[] {
  return [...groups.flat().reduce(appendMergedPerson, new Map<string, MentionPerson>()).values()];
}

export function parseMentionCache(text: string | undefined): MentionCacheFile {
  return text === undefined ? emptyCache() : parseCacheJson(text);
}

export function serializeMentionCache(cache: MentionCacheFile): string {
  return `${JSON.stringify({ people: cache.people.map(personMetadata) }, null, CACHE_INDENT)}\n`;
}

export function rewriteOutboundMentions(text: string, people: MentionPerson[]): string {
  const names: string[] = mentionNames(people);
  return names.length === 0 ? text : text.replace(mentionPattern(names), mentionMarkup(people));
}

export async function rewriteOutboundMentionMessage(
  input: RewriteOutboundMentionMessageInput,
  deps: OutboundMentionDeps,
): Promise<string> {
  const cache: MentionCacheFile = parseMentionCache(input.cacheText);
  const catalog: MentionPerson[] = await resolveCatalog(
    input.guildIds,
    cache,
    deps.listGuildMembers,
  );
  await persistIfChanged(cache, { people: catalog }, deps.writeCache);
  return rewriteOutboundMentions(
    input.text,
    mergeMentionPeople(catalog, peopleFromAliases(input.aliases)),
  );
}

function parseGuildMember(value: unknown): MentionPerson[] {
  const member: MentionMember | undefined = readMentionMember(value);
  return member === undefined ? [] : personFromMember(member);
}

function readMentionMember(value: unknown): MentionMember | undefined {
  return isRecord(value)
    ? {
        user: readMentionMemberUser(value["user"]),
        nick: readOptionalString(value["nick"]),
      }
    : undefined;
}

function readMentionMemberUser(value: unknown): MentionMemberUser | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id: unknown = value["id"];
  return typeof id === "string"
    ? {
        id,
        username: readOptionalString(value["username"]),
        global_name: readOptionalString(value["global_name"]),
      }
    : undefined;
}

function personFromMember(member: MentionMember): MentionPerson[] {
  return member.user === undefined || member.user.id.length === 0
    ? []
    : [
        {
          userId: member.user.id,
          names: uniqueNames([member.user.username, member.user.global_name, member.nick]),
        },
      ];
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function appendMergedPerson(
  people: Map<string, MentionPerson>,
  person: MentionPerson,
): Map<string, MentionPerson> {
  const current: MentionPerson | undefined = people.get(person.userId);
  return people.set(
    person.userId,
    current === undefined
      ? personMetadata(person)
      : {
          userId: person.userId,
          names: uniqueNames([...current.names, ...person.names]),
        },
  );
}

function parseCacheJson(text: string): MentionCacheFile {
  const parsed: unknown = JSON.parse(text);
  return isRecord(parsed) ? { people: parseCachedPeople(parsed["people"]) } : emptyCache();
}

function parseCachedPeople(value: unknown): MentionPerson[] {
  return Array.isArray(value) ? value.flatMap(parseCachedPerson) : [];
}

function parseCachedPerson(value: unknown): MentionPerson[] {
  if (!isRecord(value)) {
    return [];
  }
  const userId: unknown = value["userId"];
  const names: unknown = value["names"];
  return typeof userId === "string" && userId.length > 0 && Array.isArray(names)
    ? [{ userId, names: uniqueNames(names.map(readOptionalString)) }]
    : [];
}

function emptyCache(): MentionCacheFile {
  return { people: [] };
}

function personMetadata(person: MentionPerson): MentionPerson {
  return { userId: person.userId, names: uniqueNames(person.names) };
}

function uniqueNames(names: (string | undefined)[]): string[] {
  return [
    ...new Set(
      names.filter(
        (name: string | undefined): name is string => name !== undefined && name.length > 0,
      ),
    ),
  ];
}

function mentionNames(people: MentionPerson[]): string[] {
  return uniqueNames(people.flatMap((person: MentionPerson) => person.names))
    .filter((name: string) => !isReservedMentionName(name))
    .toSorted(compareNameLengthDesc);
}

function compareNameLengthDesc(left: string, right: string): number {
  return right.length - left.length;
}

function isReservedMentionName(name: string): boolean {
  return name === EVERYONE_NAME || name === HERE_NAME;
}

function mentionPattern(names: string[]): RegExp {
  return new RegExp(`(?<!<)@(${names.map(escapeRegExp).join("|")})`, "gu");
}

function escapeRegExp(value: string): string {
  return value.replace(REGEXP_SPECIAL, REGEXP_ESCAPE);
}

function mentionMarkup(people: MentionPerson[]): (matched: string, name: string) => string {
  return (matched: string, name: string): string => {
    const userId: string | undefined = userIdForName(people, name);
    return userId === undefined
      ? matched
      : `${DISCORD_MENTION_OPEN}${userId}${DISCORD_MENTION_CLOSE}`;
  };
}

function userIdForName(people: MentionPerson[], name: string): string | undefined {
  const person: MentionPerson | undefined = people.find((entry: MentionPerson) =>
    entry.names.includes(name),
  );
  return person === undefined ? undefined : person.userId;
}

async function resolveCatalog(
  guildIds: string[],
  cache: MentionCacheFile,
  listGuildMembers: (guildId: string) => Promise<MentionPerson[]>,
): Promise<MentionPerson[]> {
  return guildIds.length > 0 && cache.people.length === 0
    ? mergeMentionPeople(
        ...(await Promise.all(guildIds.map((guildId: string) => listGuildMembers(guildId)))),
      )
    : cache.people;
}

async function persistIfChanged(
  previous: MentionCacheFile,
  next: MentionCacheFile,
  writeCache: (text: string) => Promise<void>,
): Promise<void> {
  const serialized: string = serializeMentionCache(next);
  if (serialized !== serializeMentionCache(previous)) {
    await writeCache(serialized);
  }
}
