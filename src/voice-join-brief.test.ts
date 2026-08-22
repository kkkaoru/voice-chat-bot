// Runs with bun.

import {
  checkJoinTokens,
  estimateTokens,
  handleVoiceLogLine,
  parseVoiceJoinedLine,
  runVoiceJoinBrief,
  shouldCompact,
  voiceJoinBriefPrompt,
} from "./voice-join-brief.ts";

const JOINED_LINE: string =
  "2026-08-17T14:31:30.276+09:00 [discord] voice: joined guild=1015100446660100199 channel=1015100447150837823 mode=stt-tts agent=hana voiceSession=agent:hana:discord:channel:1015100447150837823 supervisorSession=agent:hana:discord:channel:1015100447150837822 voiceModel=ollama-cloud/deepseek-v4-flash";

test("parses a Discord voice joined log line", () => {
  expect(parseVoiceJoinedLine(JOINED_LINE)).toStrictEqual({
    guildId: "1015100446660100199",
    voiceChannelId: "1015100447150837823",
    supervisorSessionKey: "agent:hana:discord:channel:1015100447150837822",
    voiceSessionKey: "agent:hana:discord:channel:1015100447150837823",
  });
});

test("ignores logs that are not a voice joined line", () => {
  expect(parseVoiceJoinedLine("voice: participant joined user=1")).toBeUndefined();
});

test("estimates tokens from transcript length", () => {
  expect(estimateTokens("abcd")).toBe(1);
  expect(estimateTokens("abcdefgh")).toBe(2);
});

test("compacts only when the join token check exceeds the budget", () => {
  expect(shouldCompact(8000)).toBe(false);
  expect(shouldCompact(8001)).toBe(true);
  expect(checkJoinTokens("abcd")).toStrictEqual({
    tokens: 1,
    needsCompact: false,
  });
});

test("asks the join brief to speak recent history before the human talks", () => {
  expect(voiceJoinBriefPrompt()).toBe(
    "Voice join brief. The bot just joined the Discord voice channel. Token check and compact already finished if the history was long. Speak now, before the human talks. In 2 to 4 short Japanese sentences as スピキ, recap the recent conversation already in this prompt. If there is almost no recent talk, greet and say スピキ is listening. Do not call tools. Do not wait. Start with one Fish emotion tag.",
  );
});

test("compacts a long session then speaks the agent recap", async () => {
  const compactCalls: string[] = [];
  const agentCalls: string[] = [];
  const speakCalls: string[] = [];
  const longText: string = "x".repeat(32004);
  const check = await runVoiceJoinBrief({
    event: {
      guildId: "1015100446660100199",
      voiceChannelId: "1015100447150837823",
      supervisorSessionKey: "agent:hana:discord:channel:1015100447150837822",
      voiceSessionKey: "agent:hana:discord:channel:1015100447150837823",
    },
    sessionText: longText,
    compact: async (input) => {
      compactCalls.push(`${input.sessionKey}:${String(input.maxLines)}`);
    },
    runAgent: async (input) => {
      agentCalls.push(input.sessionKey);
      return "[happy]さっき天気の話をしてたよ";
    },
    speak: async (input) => {
      speakCalls.push(`${input.guildId}:${input.voiceSessionKey}:${input.text}`);
    },
  });
  expect(check).toStrictEqual({
    tokens: 8001,
    needsCompact: true,
  });
  expect(compactCalls).toStrictEqual(["agent:hana:discord:channel:1015100447150837822:24"]);
  expect(agentCalls).toStrictEqual(["agent:hana:discord:channel:1015100447150837822"]);
  expect(speakCalls).toStrictEqual([
    "1015100446660100199:agent:hana:discord:channel:1015100447150837823:[happy]さっき天気の話をしてたよ",
  ]);
});

test("skips compact when the join token check passes", async () => {
  const compactCalls: string[] = [];
  await runVoiceJoinBrief({
    event: {
      guildId: "1015100446660100199",
      voiceChannelId: "1015100447150837823",
      supervisorSessionKey: "agent:hana:discord:channel:1015100447150837822",
      voiceSessionKey: "agent:hana:discord:channel:1015100447150837823",
    },
    sessionText: "short",
    compact: async () => {
      compactCalls.push("compacted");
    },
    runAgent: async () => "[calm]スピキいるよ",
    speak: async () => undefined,
  });
  expect(compactCalls).toStrictEqual([]);
});

test("handles a joined log line by speaking a recap", async () => {
  const spoken: string[] = [];
  const check = await handleVoiceLogLine({
    line: JOINED_LINE,
    readSessionText: async () => "short",
    compact: async () => undefined,
    runAgent: async () => "[excited]スピキきたよ",
    speak: async (input) => {
      spoken.push(input.text);
    },
  });
  expect(check).toStrictEqual({
    tokens: 2,
    needsCompact: false,
  });
  expect(spoken).toStrictEqual(["[excited]スピキきたよ"]);
});
