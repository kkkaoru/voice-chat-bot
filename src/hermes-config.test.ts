// Runs with bun.

import { renderHermesConfigYaml, renderHermesEnvFile } from "./hermes-config.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("renders a fail-closed Hermes env for Hana", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const hana = fleet.bots[0];
  if (hana === undefined) {
    throw new Error("hana missing");
  }
  expect(
    renderHermesEnvFile({
      bot: hana,
      allowlist: fleet.allowlist,
      discordToken: "",
    }).envText,
  ).toBe(
    "DISCORD_BOT_TOKEN=\nDISCORD_ALLOWED_USERS=\nDISCORD_ALLOW_BOTS=none\nDISCORD_REQUIRE_MENTION=true\n",
  );
});

test("renders listed users into the Hermes env", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const hana = fleet.bots[0];
  if (hana === undefined) {
    throw new Error("hana missing");
  }
  expect(
    renderHermesEnvFile({
      bot: hana,
      allowlist: { guildIds: ["222"], userIds: ["111", "333"] },
      discordToken: "hermes-hana-token",
    }).envText,
  ).toBe(
    "DISCORD_BOT_TOKEN=hermes-hana-token\nDISCORD_ALLOWED_USERS=111,333\nDISCORD_ALLOW_BOTS=none\nDISCORD_REQUIRE_MENTION=true\n",
  );
});

test("renders Hana Edge voice in Hermes yaml", () => {
  const paths = resolveRepoPaths(REPO_ROOT);
  const fleet = loadFleetFromDisk({
    ...paths,
    fleetPath: paths.fleetExamplePath,
  });
  const hana = fleet.bots[0];
  if (hana === undefined) {
    throw new Error("hana missing");
  }
  expect(renderHermesConfigYaml(hana)).toBe(
    "stt:\n  enabled: true\n  provider: local\n  local:\n    model: base\ntts:\n  provider: edge\n  edge:\n    voice: ja-JP-NanamiNeural\ndiscord:\n  require_mention: true\n  allow_bots: none\n  voice_channel_inactivity_timeout_seconds: 0\ngroup_sessions_per_user: true\n",
  );
});
