// Runs with bun.

import { handleVoiceLogLine } from "./voice-join-brief.ts";

interface CommandResult {
  stdout: string;
  stderr: string;
}

interface CommandRunner {
  (args: string[]): Promise<CommandResult>;
}

interface HandleWatchedLineInput {
  line: string;
  runCommand: CommandRunner;
}

const OPENCLAW_BIN: string = "/usr/bin/openclaw";
const AGENT_ID: string = "hana";
const LOG_PREFIX: string = "voice-join-brief:";

export async function runOpenClaw(args: string[]): Promise<CommandResult> {
  const processResult = Bun.spawnSync([OPENCLAW_BIN, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  return {
    stdout: new TextDecoder().decode(processResult.stdout),
    stderr: new TextDecoder().decode(processResult.stderr),
  };
}

export function extractAgentText(raw: string): string {
  const parsed: unknown = JSON.parse(raw);
  return extractTextValue(parsed).trim();
}

export async function handleWatchedLine(input: HandleWatchedLineInput): Promise<void> {
  const result = await handleVoiceLogLine({
    line: input.line,
    readSessionText: async (sessionKey: string) => {
      const listed: CommandResult = await input.runCommand([
        "sessions",
        "--agent",
        AGENT_ID,
        "--json",
        "--limit",
        "all",
      ]);
      console.error(`${LOG_PREFIX} sessions list key=${sessionKey}`);
      return listed.stdout;
    },
    compact: async (compactInput) => {
      console.error(
        `${LOG_PREFIX} compact ${compactInput.sessionKey} maxLines=${String(compactInput.maxLines)}`,
      );
      const compactResult: CommandResult = await input.runCommand([
        "sessions",
        "compact",
        compactInput.sessionKey,
        "--agent",
        AGENT_ID,
        "--max-lines",
        String(compactInput.maxLines),
        "--json",
      ]);
      console.error(`${LOG_PREFIX} compact done ${compactResult.stdout.trim()}`);
    },
    runAgent: async (agentInput) => {
      console.error(`${LOG_PREFIX} agent recap ${agentInput.sessionKey}`);
      const agentResult: CommandResult = await input.runCommand([
        "agent",
        "--agent",
        AGENT_ID,
        "--session-key",
        agentInput.sessionKey,
        "--thinking",
        "off",
        "--timeout",
        "90",
        "--json",
        "--message",
        agentInput.message,
      ]);
      return extractAgentText(agentResult.stdout);
    },
    speak: async (speakInput) => {
      console.error(
        `${LOG_PREFIX} speak guild=${speakInput.guildId} chars=${String(speakInput.text.length)}`,
      );
      await input.runCommand([
        "agent",
        "--agent",
        AGENT_ID,
        "--session-key",
        speakInput.voiceSessionKey,
        "--thinking",
        "off",
        "--timeout",
        "60",
        "--deliver",
        "--channel",
        "discord",
        "--message",
        `Speak this exact OpenClaw answer to the Discord voice channel, without adding, removing, or rephrasing words.\nAnswer: ${speakInput.text}`,
      ]);
    },
  });
  if (result === undefined) {
    return;
  }
  console.error(
    `${LOG_PREFIX} join tokens=${String(result.tokens)} compact=${String(result.needsCompact)}`,
  );
}

export async function watchLines(input: {
  lines: AsyncIterable<string>;
  runCommand: CommandRunner;
}): Promise<void> {
  for await (const line of input.lines) {
    await handleWatchedLine({
      line,
      runCommand: input.runCommand,
    });
  }
}

function extractTextValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (value === null || typeof value !== "object") {
    return "";
  }
  const record: Record<string, unknown> = objectRecord(value);
  const direct: unknown = record["text"];
  if (typeof direct === "string") {
    return direct;
  }
  const payloads: unknown = record["payloads"];
  if (Array.isArray(payloads)) {
    return payloads.map(extractTextValue).join("");
  }
  const result: unknown = record["result"];
  return extractTextValue(result);
}

function objectRecord(value: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value));
}

async function* journalLines(): AsyncGenerator<string> {
  const journal = Bun.spawn(
    ["journalctl", "-u", "openclaw-gateway", "-f", "-n", "0", "--output=cat"],
    { stdout: "pipe" },
  );
  yield* decodeJournalChunks(journal.stdout.getReader(), new TextDecoder(), "");
}

async function* decodeJournalChunks(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  decoder: TextDecoder,
  leftover: string,
): AsyncGenerator<string> {
  const chunk = await reader.read();
  if (chunk.done) {
    return;
  }
  const parts: string[] = `${leftover}${decoder.decode(chunk.value)}`.split("\n");
  yield* parts.slice(0, -1);
  yield* decodeJournalChunks(reader, decoder, parts.at(-1) ?? "");
}

if (import.meta.main) {
  const mode: string | undefined = process.argv[2];
  if (mode === "watch") {
    await watchLines({
      lines: journalLines(),
      runCommand: runOpenClaw,
    });
  } else if (mode !== undefined) {
    await handleWatchedLine({
      line: mode,
      runCommand: runOpenClaw,
    });
  } else {
    throw new Error("usage: bun src/voice-join-watch.ts watch|<joined-log-line>");
  }
}
