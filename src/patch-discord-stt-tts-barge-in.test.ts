// Runs with bun.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  applyDiscordSttTtsBargeInPatch,
  isSttTtsBargeInPatched,
  needsSttTtsBargeInPatch,
  patchSttTtsBargeInSource,
} from "./patch-discord-stt-tts-barge-in.ts";

const ORIGINAL: string = [
  "if (entry.player.state.status === voiceSdk.AudioPlayerStatus.Playing && !realtime) {",
  "logVoiceVerbose(`capture ignored during playback: guild ${entry.guildId} channel ${entry.channelId} user ${userId}`);",
  "return;",
  "}",
].join("\n");

const PATCHED: string = [
  "if (entry.player.state.status === voiceSdk.AudioPlayerStatus.Playing && !realtime) {",
  "logVoiceVerbose(`stt-tts barge-in: stopping playback to listen guild ${entry.guildId} channel ${entry.channelId} user ${userId}`);",
  "entry.player.stop(true);",
  "}",
].join("\n");

test("detects an unpatched Discord playback ignore", () => {
  expect(needsSttTtsBargeInPatch(ORIGINAL)).toBe(true);
  expect(isSttTtsBargeInPatched(ORIGINAL)).toBe(false);
});

test("replaces ignore-and-return with stop-and-listen", () => {
  expect(patchSttTtsBargeInSource({ source: ORIGINAL })).toBe(PATCHED);
});

test("does not rewrite an already patched source", () => {
  expect(needsSttTtsBargeInPatch(PATCHED)).toBe(false);
  expect(isSttTtsBargeInPatched(PATCHED)).toBe(true);
  expect(patchSttTtsBargeInSource({ source: PATCHED })).toBe(PATCHED);
});

test("leaves unrelated javascript unchanged", () => {
  expect(patchSttTtsBargeInSource({ source: "const ready = true;" })).toBe("const ready = true;");
});

test("writes the barge-in patch into a javascript file under the search root", async () => {
  const root: string = join(tmpdir(), "stt-tts-barge-in");
  const path: string = join(root, "nested", "manager.runtime.js");
  await mkdir(join(root, "nested"), { recursive: true });
  await writeFile(path, ORIGINAL, "utf8");
  const patched: string[] = await applyDiscordSttTtsBargeInPatch({ root });
  expect(patched.length).toBe(1);
  expect(isSttTtsBargeInPatched(await readFile(path, "utf8"))).toBe(true);
  const second: string[] = await applyDiscordSttTtsBargeInPatch({ root });
  expect(second).toStrictEqual([]);
});

test("throws when the playback ignore marker is incomplete", () => {
  expect(() => patchSttTtsBargeInSource({ source: "capture ignored during playback" })).toThrow(
    "Discord stt-tts playback ignore marker was not found",
  );
});
