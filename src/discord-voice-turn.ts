// Runs with bun.

const DISCORD_VOICE_MESSAGE_PROVIDER: string = "discord-voice";

export function isDiscordVoiceMessageProvider(value: unknown): boolean {
  return value === DISCORD_VOICE_MESSAGE_PROVIDER;
}

export function readMessageProvider(context: unknown): string | undefined {
  if (!isRecord(context)) {
    return undefined;
  }
  const direct: unknown = context["messageProvider"];
  if (typeof direct === "string" && direct.length > 0) {
    return direct;
  }
  const nested: unknown = context["context"];
  if (!isRecord(nested)) {
    return undefined;
  }
  const nestedProvider: unknown = nested["messageProvider"];
  return typeof nestedProvider === "string" && nestedProvider.length > 0
    ? nestedProvider
    : undefined;
}

export function isDiscordVoiceTurn(input: {
  messageProvider?: unknown;
  context?: unknown;
}): boolean {
  return (
    isDiscordVoiceMessageProvider(input.messageProvider) ||
    isDiscordVoiceMessageProvider(readMessageProvider(input.context))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
