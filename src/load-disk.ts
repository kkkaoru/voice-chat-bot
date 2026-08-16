// Runs with bun.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

import type { BotProfile } from "./bot-profile.ts";
import type { LoadedFleet } from "./fleet.ts";
import { loadFleet } from "./fleet.ts";
import type { HermesEnvFile } from "./hermes-config.ts";
import { renderHermesConfigYaml, renderHermesEnvFile } from "./hermes-config.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import type { ProcessEnv } from "./ready-state.ts";

interface WriteRuntimeInput {
  paths: RepoPaths;
  fleet: LoadedFleet;
  env: ProcessEnv;
}

interface WrittenRuntime {
  openclawConfigPath: string;
  hermesBotDirs: string[];
}

interface WriteHermesBotInput {
  runtimeDir: string;
  bot: BotProfile;
  allowlist: LoadedFleet["allowlist"];
  env: ProcessEnv;
}

const UTF8: BufferEncoding = "utf8";
const WORKSPACE_PREFIX: string = "/home/node/.openclaw/workspace";
const WORKSPACE_PREFIX_ENV: string = "OPENCLAW_WORKSPACE_PREFIX";
const EMPTY_TOKEN: string = "";

export type { WriteRuntimeInput, WrittenRuntime };

export function readTextFile(path: string): string {
  return readFileSync(path, UTF8);
}

export function loadFleetFromDisk(paths: RepoPaths): LoadedFleet {
  return loadFleet({
    fleetPath: paths.fleetPath,
    configRoot: paths.root,
    reader: { readText: readTextFile },
  });
}

export function writeRuntimeFiles(input: WriteRuntimeInput): WrittenRuntime {
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: input.fleet,
    workspacePrefix: resolveWorkspacePrefix(input.env),
    env: input.env,
  });
  mkdirSync(input.paths.runtimeDir, { recursive: true });
  writeFileSync(input.paths.openclawConfigPath, `${JSON.stringify(rendered, null, 2)}\n`, UTF8);
  const hermesBotDirs: string[] = input.fleet.bots.map((bot: BotProfile) =>
    writeHermesBotRuntime({
      runtimeDir: input.paths.hermesRuntimeDir,
      bot,
      allowlist: input.fleet.allowlist,
      env: input.env,
    }),
  );
  return {
    openclawConfigPath: input.paths.openclawConfigPath,
    hermesBotDirs,
  };
}

function resolveWorkspacePrefix(env: ProcessEnv): string {
  const value: string | undefined = env[WORKSPACE_PREFIX_ENV];
  return value === undefined || value.length === 0 ? WORKSPACE_PREFIX : value;
}

function writeHermesBotRuntime(input: WriteHermesBotInput): string {
  const botDir: string = `${input.runtimeDir}/${input.bot.id}`;
  mkdirSync(botDir, { recursive: true });
  const tokenValue: string | undefined = input.env[input.bot.stacks.hermes.tokenEnv];
  const envFile: HermesEnvFile = renderHermesEnvFile({
    bot: input.bot,
    allowlist: input.allowlist,
    discordToken: tokenValue === undefined ? EMPTY_TOKEN : tokenValue,
  });
  writeFileSync(`${botDir}/.env`, envFile.envText, UTF8);
  writeFileSync(`${botDir}/config.yaml`, renderHermesConfigYaml(input.bot), UTF8);
  return botDir;
}
