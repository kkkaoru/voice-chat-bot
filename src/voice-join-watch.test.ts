// Runs with bun.

import { extractAgentText, handleWatchedLine, watchLines } from "./voice-join-watch.ts";

const JOINED_LINE: string =
  "voice: joined guild=1015100446660100199 channel=1015100447150837823 voiceSession=agent:hana:discord:channel:1015100447150837823 supervisorSession=agent:hana:discord:channel:1015100447150837822";

test("reads agent text from a payloads JSON reply", () => {
  expect(extractAgentText('{"payloads":[{"text":"[happy]さっき天気の話をしてたよ"}]}')).toBe(
    "[happy]さっき天気の話をしてたよ",
  );
});

test("reads agent text from a nested result JSON reply", () => {
  expect(extractAgentText('{"result":{"text":"[calm]スピキいるよ"}}')).toBe("[calm]スピキいるよ");
});

test("reads a bare text JSON reply", () => {
  expect(extractAgentText('{"text":"[excited]きたよ"}')).toBe("[excited]きたよ");
});

test("treats non-text agent JSON as an empty reply", () => {
  expect(extractAgentText("1")).toBe("");
  expect(extractAgentText("null")).toBe("");
  expect(extractAgentText("{}")).toBe("");
});

test("runs compact and speak commands for a long joined session", async () => {
  const commands: string[][] = [];
  await handleWatchedLine({
    line: JOINED_LINE,
    runCommand: async (args: string[]) => {
      commands.push(args);
      return args[0] === "agent"
        ? { stdout: '{"text":"[happy]さっき天気の話をしてたよ"}', stderr: "" }
        : { stdout: "x".repeat(32004), stderr: "" };
    },
  });
  expect(commands[0]?.[0]).toBe("sessions");
  expect(commands[1]?.[1]).toBe("compact");
  expect(commands[2]?.[0]).toBe("agent");
  expect(commands[3]?.[0]).toBe("agent");
});

test("ignores non-join lines without running OpenClaw", async () => {
  const commands: string[][] = [];
  await handleWatchedLine({
    line: "voice: participant joined user=1",
    runCommand: async (args: string[]) => {
      commands.push(args);
      return { stdout: "", stderr: "" };
    },
  });
  expect(commands).toStrictEqual([]);
});

test("watches streamed lines and speaks a recap", async () => {
  const commands: string[][] = [];
  await watchLines({
    lines: (async function* () {
      yield "noise";
      yield JOINED_LINE;
    })(),
    runCommand: async (args: string[]) => {
      commands.push(args);
      return args[0] === "agent"
        ? { stdout: '{"text":"[calm]スピキいるよ"}', stderr: "" }
        : { stdout: "short", stderr: "" };
    },
  });
  expect(commands[0]?.[0]).toBe("sessions");
  expect(commands[1]?.[0]).toBe("agent");
  expect(commands[2]?.[0]).toBe("agent");
});
