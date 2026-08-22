// Runs with bun.

interface VoiceJoinEvent {
  guildId: string;
  voiceChannelId: string;
  supervisorSessionKey: string;
  voiceSessionKey: string;
}

interface TokenCheck {
  tokens: number;
  needsCompact: boolean;
}

interface CompactInput {
  sessionKey: string;
  maxLines: number;
}

interface AgentInput {
  sessionKey: string;
  message: string;
}

interface SpeakInput {
  text: string;
  guildId: string;
  voiceSessionKey: string;
}

interface RunVoiceJoinBriefInput {
  event: VoiceJoinEvent;
  sessionText: string;
  compact: (input: CompactInput) => Promise<void>;
  runAgent: (input: AgentInput) => Promise<string>;
  speak: (input: SpeakInput) => Promise<void>;
}

interface HandleVoiceLogLineInput {
  line: string;
  readSessionText: (sessionKey: string) => Promise<string>;
  compact: (input: CompactInput) => Promise<void>;
  runAgent: (input: AgentInput) => Promise<string>;
  speak: (input: SpeakInput) => Promise<void>;
}

const CHARS_PER_TOKEN: number = 4;
const COMPACT_TOKEN_THRESHOLD: number = 8000;
const COMPACT_KEEP_LINES: number = 24;
const JOINED_MARKER: string = "voice: joined ";
const VOICE_JOIN_BRIEF_PROMPT: string = [
  "Voice join brief.",
  "The bot just joined the Discord voice channel.",
  "Token check and compact already finished if the history was long.",
  "Speak now, before the human talks.",
  "In 2 to 4 short Japanese sentences as スピキ, recap the recent conversation already in this prompt.",
  "If there is almost no recent talk, greet and say スピキ is listening.",
  "Do not call tools. Do not wait. Start with one Fish emotion tag.",
].join(" ");

export type { TokenCheck, VoiceJoinEvent };

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

export function shouldCompact(tokens: number): boolean {
  return tokens > COMPACT_TOKEN_THRESHOLD;
}

export function voiceJoinBriefPrompt(): string {
  return VOICE_JOIN_BRIEF_PROMPT;
}

export function parseVoiceJoinedLine(line: string): VoiceJoinEvent | undefined {
  if (!line.includes(JOINED_MARKER)) {
    return undefined;
  }
  const guildId: string | undefined = matchField(line, "guild");
  const voiceChannelId: string | undefined = matchField(line, "channel");
  const supervisorSessionKey: string | undefined = matchField(line, "supervisorSession");
  const voiceSessionKey: string | undefined = matchField(line, "voiceSession");
  return guildId === undefined ||
    voiceChannelId === undefined ||
    supervisorSessionKey === undefined ||
    voiceSessionKey === undefined
    ? undefined
    : {
        guildId,
        voiceChannelId,
        supervisorSessionKey,
        voiceSessionKey,
      };
}

export function checkJoinTokens(sessionText: string): TokenCheck {
  const tokens: number = estimateTokens(sessionText);
  return {
    tokens,
    needsCompact: shouldCompact(tokens),
  };
}

export async function handleVoiceLogLine(
  input: HandleVoiceLogLineInput,
): Promise<TokenCheck | undefined> {
  const event: VoiceJoinEvent | undefined = parseVoiceJoinedLine(input.line);
  return event === undefined
    ? undefined
    : runVoiceJoinBrief({
        event,
        sessionText: await input.readSessionText(event.supervisorSessionKey),
        compact: input.compact,
        runAgent: input.runAgent,
        speak: input.speak,
      });
}

export async function runVoiceJoinBrief(input: RunVoiceJoinBriefInput): Promise<TokenCheck> {
  const check: TokenCheck = checkJoinTokens(input.sessionText);
  if (check.needsCompact) {
    await input.compact({
      sessionKey: input.event.supervisorSessionKey,
      maxLines: COMPACT_KEEP_LINES,
    });
  }
  const spoken: string = await input.runAgent({
    sessionKey: input.event.supervisorSessionKey,
    message: voiceJoinBriefPrompt(),
  });
  await input.speak({
    text: spoken,
    guildId: input.event.guildId,
    voiceSessionKey: input.event.voiceSessionKey,
  });
  return check;
}

function matchField(line: string, name: string): string | undefined {
  const matched: RegExpMatchArray | null = line.match(new RegExp(`${name}=([^ \\n]+)`));
  return matched?.[1];
}
