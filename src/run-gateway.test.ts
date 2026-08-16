// Runs with bun.

import type { RunGatewayResult } from "./run-gateway.ts";
import { runGateway } from "./run-gateway.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("prepare writes runtime and reports a wait-state without tokens", () => {
  const chunks: string[] = [];
  const result: RunGatewayResult = runGateway({
    cwd: REPO_ROOT,
    env: {},
    stdout: {
      write: (chunk: string) => {
        chunks.push(chunk);
        return true;
      },
    },
    mode: "prepare",
  });
  expect(result.ready.status).toBe("ready-waiting-for-tokens");
  expect(result.ready.message).toBe("token not provided in this environment");
  expect(result.ready.botCount).toBe(1);
  expect(result.fleet.bots[0]?.id).toBe("hana");
  expect(result.runtimeConfigPath).toBe(`${REPO_ROOT}/deploy/runtime/openclaw.json`);
  expect(chunks.length).toBe(1);
});

test("serve mode also stays in the wait-state without tokens", () => {
  const result: RunGatewayResult = runGateway({
    cwd: REPO_ROOT,
    env: {},
    stdout: {
      write: (_chunk: string) => true,
    },
    mode: "serve",
  });
  expect(result.ready.status).toBe("ready-waiting-for-tokens");
  expect(result.ready.message).toBe("token not provided in this environment");
});
