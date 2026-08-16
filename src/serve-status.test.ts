// Runs with bun.

import { loadFleetFromDisk } from "./load-disk.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";
import type { ReadyState } from "./ready-state.ts";
import { evaluateReadyState } from "./ready-state.ts";
import { formatServeStatus } from "./serve-status.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("formats the wait-state serve line", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const ready: ReadyState = evaluateReadyState({
    fleet: loadFleetFromDisk(paths),
    env: {},
  });
  expect(formatServeStatus(ready)).toBe(
    "ready-waiting-for-tokens: token not provided in this environment; bots=1\n",
  );
});
