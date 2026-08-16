// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import type { WrittenRuntime } from "./load-disk.ts";
import { loadFleetFromDisk, writeRuntimeFiles } from "./load-disk.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";
import type { ProcessEnv, ReadyState } from "./ready-state.ts";
import { evaluateReadyState } from "./ready-state.ts";

interface WriteStream {
  write: (chunk: string) => boolean;
}

interface RunGatewayInput {
  cwd: string;
  env: ProcessEnv;
  stdout: WriteStream;
  mode: "serve" | "prepare";
}

interface RunGatewayResult {
  ready: ReadyState;
  fleet: LoadedFleet;
  runtimeConfigPath: string;
}

const READY_PREFIX: string = "voice-chat-bot ready";

export type { RunGatewayInput, RunGatewayResult, WriteStream };

export function runGateway(input: RunGatewayInput): RunGatewayResult {
  const paths: RepoPaths = resolveRepoPaths(input.cwd);
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const ready: ReadyState = evaluateReadyState({ fleet, env: input.env });
  const written: WrittenRuntime = writeRuntimeFiles({ paths, fleet, env: input.env });
  input.stdout.write(`${READY_PREFIX} ${JSON.stringify(ready)}\n`);
  return {
    ready,
    fleet,
    runtimeConfigPath: written.openclawConfigPath,
  };
}
