// Runs with bun.

interface ChannelNote {
  channelId: string;
  kind: ChannelKind;
  name: string;
  summary: string;
  parentId?: string;
}

interface ChannelNotesFile {
  notes: ChannelNote[];
}

interface ChannelMeta {
  kind: ChannelKind;
  name: string;
  parentId?: string;
}

interface ChannelNotesDeps {
  readNotes: () => Promise<string | undefined>;
  writeNotes: (text: string) => Promise<void>;
}

interface RecordChannelTurnInput {
  channelId: string;
  userText: string;
  assistantText: string;
  meta?: ChannelMeta;
}

interface LookupChannelNotesInput {
  prompt: string;
}

type ChannelKind = "text" | "forum" | "thread";

const MAX_SUMMARY_CHARS: number = 120;
const MAX_TOPIC_CHARS: number = 80;
const MAX_INDEX_NOTES: number = 8;
const SUMMARY_JOIN: string = " / ";
const SNOWFLAKE_PATTERN: RegExp = /\b(\d{17,20})\b/g;
const CHANNEL_MENTION_PATTERN: RegExp = /<#(\d{17,20})>/g;
const LOOKUP_PATTERN: RegExp =
  /フォーラム|チャンネル|スレッド|別チャン|他のチャン|他チャン|あっちの|前に話|前の話|どこで話|どのチャン/;
const LEADING_WHITESPACE: RegExp = /^[\s\u200b\ufeff]+/;
const USER_MENTION_TOKEN: RegExp = /<@!?\d+>/g;
const AT_NAME_TOKEN: RegExp = /@([^\s@]+)/g;

export type {
  ChannelKind,
  ChannelMeta,
  ChannelNote,
  ChannelNotesDeps,
  ChannelNotesFile,
  LookupChannelNotesInput,
  RecordChannelTurnInput,
};

export function isChannelLookupPrompt(text: string): boolean {
  return LOOKUP_PATTERN.test(text) || extractChannelIds(text).length > 0;
}

export function extractChannelIds(text: string): string[] {
  return uniqueStrings([
    ...[...text.matchAll(CHANNEL_MENTION_PATTERN)].map((match: string[]) => match[1] ?? ""),
    ...[...text.matchAll(SNOWFLAKE_PATTERN)].map((match: string[]) => match[1] ?? ""),
  ]);
}

export function topicFromUserText(text: string): string {
  const cleaned: string = text
    .replace(USER_MENTION_TOKEN, " ")
    .replace(AT_NAME_TOKEN, " ")
    .replace(LEADING_WHITESPACE, "")
    .replace(/\s+/g, " ")
    .trim();
  return clipText(cleaned, MAX_TOPIC_CHARS);
}

export function foldChannelSummary(previous: string, topic: string): string {
  if (topic.length === 0) {
    return clipText(previous, MAX_SUMMARY_CHARS);
  }
  if (previous.length === 0 || previous === topic) {
    return clipText(topic, MAX_SUMMARY_CHARS);
  }
  return previous.includes(topic)
    ? clipText(previous, MAX_SUMMARY_CHARS)
    : clipText(`${topic}${SUMMARY_JOIN}${previous}`, MAX_SUMMARY_CHARS);
}

export function parseChannelNotes(text: string | undefined): ChannelNotesFile {
  return text === undefined ? emptyNotes() : parseNotesJson(text);
}

export function serializeChannelNotes(file: ChannelNotesFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function formatChannelNotesLookup(
  file: ChannelNotesFile,
  prompt: string,
): string | undefined {
  if (!isChannelLookupPrompt(prompt) || file.notes.length === 0) {
    return undefined;
  }
  const requested: string[] = extractChannelIds(prompt);
  return requested.length === 0
    ? formatNotesIndex(file.notes)
    : formatRequestedNotes(file.notes, requested);
}

export async function recordChannelTurn(
  input: RecordChannelTurnInput,
  deps: ChannelNotesDeps,
): Promise<ChannelNotesFile | undefined> {
  const topic: string = topicFromUserText(input.userText);
  if (topic.length === 0 || input.assistantText.trim().length === 0) {
    return undefined;
  }
  const file: ChannelNotesFile = parseChannelNotes(await deps.readNotes());
  const next: ChannelNotesFile = {
    notes: upsertNote(file.notes, input.channelId, topic, input.meta),
  };
  await deps.writeNotes(serializeChannelNotes(next));
  return next;
}

export function lastMessageText(messages: unknown, role: string): string {
  if (!Array.isArray(messages)) {
    return "";
  }
  const match: unknown = [...messages].reverse().find((message: unknown) => hasRole(message, role));
  return messageText(match);
}

export async function lookupChannelNotes(
  input: LookupChannelNotesInput,
  deps: ChannelNotesDeps,
): Promise<{ appendContext: string } | undefined> {
  const context: string | undefined = formatChannelNotesLookup(
    parseChannelNotes(await deps.readNotes()),
    input.prompt,
  );
  return context === undefined ? undefined : { appendContext: context };
}

function emptyNotes(): ChannelNotesFile {
  return { notes: [] };
}

function parseNotesJson(text: string): ChannelNotesFile {
  const parsed: unknown = JSON.parse(text);
  return isRecord(parsed) ? { notes: parseNoteList(parsed["notes"]) } : emptyNotes();
}

function parseNoteList(value: unknown): ChannelNote[] {
  return Array.isArray(value) ? value.flatMap(parseNote) : [];
}

function parseNote(value: unknown): ChannelNote[] {
  if (!isRecord(value)) {
    return [];
  }
  const channelId: unknown = value["channelId"];
  const kind: unknown = value["kind"];
  const name: unknown = value["name"];
  const summary: string = readSummary(value);
  const parentId: unknown = value["parentId"];
  return typeof channelId === "string" &&
    isChannelKind(kind) &&
    typeof name === "string" &&
    channelId.length > 0
    ? [noteFromFields(channelId, kind, name, summary, parentId)]
    : [];
}

function readSummary(value: Record<string, unknown>): string {
  const summary: unknown = value["summary"];
  if (typeof summary === "string") {
    return clipText(summary, MAX_SUMMARY_CHARS);
  }
  const topics: unknown = value["topics"];
  return isStringArray(topics)
    ? clipText(
        topics.filter((topic: string) => topic.length > 0).join(SUMMARY_JOIN),
        MAX_SUMMARY_CHARS,
      )
    : "";
}

function noteFromFields(
  channelId: string,
  kind: ChannelKind,
  name: string,
  summary: string,
  parentId: unknown,
): ChannelNote {
  return typeof parentId === "string" && parentId.length > 0
    ? { channelId, kind, name, summary, parentId }
    : { channelId, kind, name, summary };
}

function isChannelKind(value: unknown): value is ChannelKind {
  return value === "text" || value === "forum" || value === "thread";
}

function upsertNote(
  notes: ChannelNote[],
  channelId: string,
  topic: string,
  meta: ChannelMeta | undefined,
): ChannelNote[] {
  const current: ChannelNote | undefined = notes.find(
    (note: ChannelNote) => note.channelId === channelId,
  );
  const updated: ChannelNote = mergeNote(current, channelId, topic, meta);
  return [...notes.filter((note: ChannelNote) => note.channelId !== channelId), updated];
}

function mergeNote(
  current: ChannelNote | undefined,
  channelId: string,
  topic: string,
  meta: ChannelMeta | undefined,
): ChannelNote {
  const base: ChannelNote =
    current === undefined
      ? {
          channelId,
          kind: meta?.kind ?? "text",
          name: meta?.name ?? channelId,
          summary: "",
          ...optionalParent(meta?.parentId),
        }
      : current;
  return {
    channelId: base.channelId,
    kind: meta?.kind ?? base.kind,
    name: meta?.name ?? base.name,
    summary: foldChannelSummary(base.summary, topic),
    ...optionalParent(meta?.parentId ?? base.parentId),
  };
}

function optionalParent(
  parentId: string | undefined,
): { parentId: string } | Record<string, never> {
  return parentId === undefined || parentId.length === 0 ? {} : { parentId };
}

function formatNotesIndex(notes: ChannelNote[]): string {
  return [
    "Saved Discord channel and forum notes. Use these only for this lookup. Then call the message tool if you need the actual messages.",
    ...newestNotes(notes).map(formatNoteLine),
  ].join("\n");
}

function formatRequestedNotes(notes: ChannelNote[], requested: string[]): string | undefined {
  const matched: ChannelNote[] = notes.filter((note: ChannelNote) =>
    requested.includes(note.channelId),
  );
  return matched.length === 0
    ? undefined
    : [
        "Saved notes for the requested Discord channel or forum. Use the message tool if you need the actual messages.",
        ...matched.map(formatNoteLine),
      ].join("\n");
}

function newestNotes(notes: ChannelNote[]): ChannelNote[] {
  return [...notes].reverse().slice(0, MAX_INDEX_NOTES);
}

function formatNoteLine(note: ChannelNote): string {
  return note.summary.length === 0
    ? `${note.kind} ${note.channelId} #${note.name}`
    : `${note.kind} ${note.channelId} #${note.name} ${note.summary}`;
}

function clipText(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : text.slice(0, maxChars);
}

function hasRole(message: unknown, role: string): boolean {
  return isRecord(message) && message["role"] === role;
}

function messageText(message: unknown): string {
  if (!isRecord(message)) {
    return "";
  }
  const content: unknown = message["content"];
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }
  return content
    .map(textPart)
    .filter((part: string) => part.length > 0)
    .join("\n");
}

function textPart(part: unknown): string {
  if (typeof part === "string") {
    return part;
  }
  if (!isRecord(part) || part["type"] !== "text") {
    return "";
  }
  const text: unknown = part["text"];
  return typeof text === "string" ? text : "";
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter((value: string) => value.length > 0))];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown) => typeof entry === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
