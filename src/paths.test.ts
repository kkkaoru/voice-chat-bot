// Runs with bun.

import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

test("resolves committed config and runtime paths", () => {
  const paths: RepoPaths = resolveRepoPaths("/repo");
  expect(paths.root).toBe("/repo");
  expect(paths.fleetPath).toBe("/repo/config/fleet.json");
  expect(paths.fleetExamplePath).toBe("/repo/config/fleet.example.json");
  expect(paths.runtimeDir).toBe("/repo/deploy/runtime");
  expect(paths.openclawConfigPath).toBe("/repo/deploy/runtime/openclaw.json");
  expect(paths.hermesRuntimeDir).toBe("/repo/deploy/runtime/hermes");
});
