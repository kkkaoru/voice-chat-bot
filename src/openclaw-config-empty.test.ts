// Runs with bun.

import { renderOpenClawConfig } from "./openclaw-config.ts";

test("refuses to render OpenClaw config without bots", () => {
  expect(() => {
    renderOpenClawConfig({
      fleet: {
        allowlist: { guildIds: [], userIds: [] },
        rooms: [],
        commands: [],
        bots: [],
      },
      workspacePrefix: "/home/node/.openclaw/workspace",
      env: {},
    });
  }).toThrow("Cannot render OpenClaw config without bot identities");
});
