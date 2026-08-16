// Runs with bun.

import { loadFleetFromDisk } from "./load-disk.ts";
import { resolveRepoPaths } from "./paths.ts";
import { evaluateReadyState } from "./ready-state.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("missing tokens wait instead of launching", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const ready = evaluateReadyState({ fleet, env: {} });
  expect(ready.status).toBe("ready-waiting-for-tokens");
  expect(ready.message).toBe("token not provided in this environment");
  expect(ready.botCount).toBe(1);
  expect(ready.allowlistClosed).toBe(true);
  expect(ready.stacks[0]?.stack).toBe("openclaw");
  expect(ready.stacks[0]?.status).toBe("ready-waiting-for-tokens");
  expect(ready.stacks[1]?.stack).toBe("hermes");
  expect(ready.stacks[1]?.status).toBe("ready-waiting-for-tokens");
});

test("launches when every Discord token is present", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const ready = evaluateReadyState({
    fleet,
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
      DISCORD_BOT_TOKEN_HERMES_HANA: "hermes-hana",
    },
  });
  expect(ready.status).toBe("ready-launching");
  expect(ready.message).toBe("Discord tokens present; launching stack");
  expect(ready.stacks[0]?.status).toBe("ready-launching");
  expect(ready.stacks[1]?.status).toBe("ready-launching");
});

test("keeps a stack waiting when only the other stack has tokens", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const ready = evaluateReadyState({
    fleet,
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(ready.status).toBe("ready-launching");
  expect(ready.stacks[0]?.status).toBe("ready-launching");
  expect(ready.stacks[1]?.status).toBe("ready-waiting-for-tokens");
  expect(ready.stacks[1]?.message).toBe("token not provided in this environment");
});
