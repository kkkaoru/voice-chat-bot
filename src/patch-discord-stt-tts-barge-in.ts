// Runs with bun.

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

interface PatchDiscordBargeInInput {
  source: string;
}

interface ApplyDiscordBargeInPatchInput {
  root: string;
}

const IGNORE_DURING_PLAYBACK: string =
  "logVoiceVerbose(`capture ignored during playback: guild ${entry.guildId} channel ${entry.channelId} user ${userId}`);";
const RETURN_AFTER_IGNORE: string = "return;";
const BARGE_IN_LOG: string =
  "logVoiceVerbose(`stt-tts barge-in: stopping playback to listen guild ${entry.guildId} channel ${entry.channelId} user ${userId}`);";
const STOP_PLAYBACK: string = "entry.player.stop(true);";
const JS_EXTENSIONS: string[] = [".js", ".mjs", ".cjs"];

export function isSttTtsBargeInPatched(source: string): boolean {
  return source.includes("stt-tts barge-in: stopping playback to listen");
}

export function needsSttTtsBargeInPatch(source: string): boolean {
  return source.includes("capture ignored during playback") && !isSttTtsBargeInPatched(source);
}

export function patchSttTtsBargeInSource(input: PatchDiscordBargeInInput): string {
  if (isSttTtsBargeInPatched(input.source) || !needsSttTtsBargeInPatch(input.source)) {
    return input.source;
  }
  const ignoreIndex: number = input.source.indexOf(IGNORE_DURING_PLAYBACK);
  if (ignoreIndex < 0) {
    throw new Error("Discord stt-tts playback ignore marker was not found");
  }
  const afterIgnore: string = input.source.slice(ignoreIndex + IGNORE_DURING_PLAYBACK.length);
  const returnIndex: number = afterIgnore.indexOf(RETURN_AFTER_IGNORE);
  if (returnIndex < 0) {
    throw new Error("Discord stt-tts playback ignore return was not found");
  }
  return [
    input.source.slice(0, ignoreIndex),
    BARGE_IN_LOG,
    afterIgnore.slice(0, returnIndex),
    STOP_PLAYBACK,
    afterIgnore.slice(returnIndex + RETURN_AFTER_IGNORE.length),
  ].join("");
}

export async function applyDiscordSttTtsBargeInPatch(
  input: ApplyDiscordBargeInPatchInput,
): Promise<string[]> {
  const files: string[] = await listJavascriptFiles(input.root);
  const patched: string[] = [];
  const writes: Array<Promise<void>> = files.flatMap((path: string) => {
    return [
      readFile(path, "utf8").then(async (source: string) => {
        if (!needsSttTtsBargeInPatch(source)) {
          return;
        }
        await writeFile(path, patchSttTtsBargeInSource({ source }), "utf8");
        patched.push(path);
      }),
    ];
  });
  await Promise.all(writes);
  return patched;
}

async function listJavascriptFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const nested: string[][] = await Promise.all(
    entries.map(async (entry) => {
      const path: string = join(root, entry.name);
      if (entry.isDirectory()) {
        return listJavascriptFiles(path);
      }
      return JS_EXTENSIONS.some((suffix: string) => entry.name.endsWith(suffix)) ? [path] : [];
    }),
  );
  return nested.flat();
}

async function runCli(root: string | undefined): Promise<void> {
  if (root === undefined || root.length === 0) {
    throw new Error("Usage: bun src/patch-discord-stt-tts-barge-in.ts <search-root>");
  }
  const patched: string[] = await applyDiscordSttTtsBargeInPatch({ root });
  console.log(patched.length === 0 ? "stt-tts barge-in already applied" : patched.join("\n"));
}

if (import.meta.main) {
  await runCli(process.argv[2]);
}
