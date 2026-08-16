// Runs with bun.

import { parseMode } from "./argv.ts";
import type { GatewayMode } from "./argv.ts";
import type { RunGatewayResult } from "./run-gateway.ts";
import { runGateway } from "./run-gateway.ts";
import { formatServeStatus } from "./serve-status.ts";

const SERVE_MODE: GatewayMode = "serve";
const KEEP_ALIVE_MS: number = 60000;

const mode: GatewayMode = parseMode(process.argv[2]);
const result: RunGatewayResult = runGateway({
  cwd: process.cwd(),
  env: process.env,
  stdout: process.stdout,
  mode,
});

if (mode === SERVE_MODE) {
  process.stdout.write(formatServeStatus(result.ready));
  setInterval(() => {
    process.stdout.write("voice-chat-bot still running\n");
  }, KEEP_ALIVE_MS);
}
