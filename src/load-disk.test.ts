// Runs with bun.

import { readFileSync } from "node:fs";

import type { LoadedFleet } from "./fleet.ts";
import type { WrittenRuntime } from "./load-disk.ts";
import { loadFleetFromDisk, writeRuntimeFiles } from "./load-disk.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;
const UTF8: BufferEncoding = "utf8";

test("writes OpenClaw and Hermes runtime files from the shipped fleet", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const written: WrittenRuntime = writeRuntimeFiles({
    paths,
    fleet,
    env: {
      DISCORD_BOT_TOKEN_HERMES_HANA: "hermes-hana-token",
    },
  });
  expect(written.openclawConfigPath).toBe(`${REPO_ROOT}/deploy/runtime/openclaw.json`);
  expect(written.hermesBotDirs).toStrictEqual([`${REPO_ROOT}/deploy/runtime/hermes/hana`]);
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).agents.entries.hana.identity.name,
  ).toBe("スピキ");
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).agents.entries.hana.tts.providers[
      "fish-audio"
    ].speakerVoiceId,
  ).toBe("3dac2f5a837d43458d87918ef24b344d");
  expect(JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).channels.discord.enabled).toBe(
    false,
  );
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).channels.discord.accounts,
  ).toStrictEqual({});
  expect(readFileSync(`${REPO_ROOT}/deploy/runtime/hermes/hana/.env`, UTF8)).toBe(
    "DISCORD_BOT_TOKEN=hermes-hana-token\nDISCORD_ALLOWED_USERS=\nDISCORD_ALLOW_BOTS=none\nDISCORD_REQUIRE_MENTION=true\n",
  );
});

test("writes OpenClaw Discord accounts when tokens are present", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const written: WrittenRuntime = writeRuntimeFiles({
    paths,
    fleet,
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).channels.discord.enabled).toBe(
    true,
  );
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).channels.discord.accounts.hana.token
      .id,
  ).toBe("DISCORD_BOT_TOKEN_OPENCLAW_HANA");
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).channels.discord.accounts.hana.voice
      .tts.providers["fish-audio"].speakerVoiceId,
  ).toBe("3dac2f5a837d43458d87918ef24b344d");
});

test("writes native OpenClaw workspace paths from OPENCLAW_WORKSPACE_PREFIX", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const written: WrittenRuntime = writeRuntimeFiles({
    paths,
    fleet,
    env: {
      OPENCLAW_WORKSPACE_PREFIX: "/home/openclaw/.openclaw/workspace",
    },
  });
  expect(
    JSON.parse(readFileSync(written.openclawConfigPath, UTF8)).agents.entries.hana.workspace,
  ).toBe("/home/openclaw/.openclaw/workspace/hana");
});
