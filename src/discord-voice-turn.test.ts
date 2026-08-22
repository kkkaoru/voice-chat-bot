// Runs with bun.

import {
  isDiscordVoiceMessageProvider,
  isDiscordVoiceTurn,
  readMessageProvider,
} from "./discord-voice-turn.ts";

test("recognizes the OpenClaw Discord voice message provider", () => {
  expect(isDiscordVoiceMessageProvider("discord-voice")).toBe(true);
  expect(isDiscordVoiceMessageProvider("discord")).toBe(false);
  expect(isDiscordVoiceMessageProvider(undefined)).toBe(false);
});

test("reads a message provider from hook context", () => {
  expect(readMessageProvider({ messageProvider: "discord-voice" })).toBe("discord-voice");
  expect(readMessageProvider({ context: { messageProvider: "discord-voice" } })).toBe(
    "discord-voice",
  );
  expect(readMessageProvider({ channelId: "1015100447150837822" })).toBe(undefined);
});

test("treats a Discord voice consult as a voice turn", () => {
  expect(isDiscordVoiceTurn({ messageProvider: "discord-voice" })).toBe(true);
  expect(isDiscordVoiceTurn({ context: { messageProvider: "discord-voice" } })).toBe(true);
  expect(isDiscordVoiceTurn({ messageProvider: "discord" })).toBe(false);
});
