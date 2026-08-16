// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("renders allowlisted guilds into OpenClaw config", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withGuilds: LoadedFleet = {
    allowlist: { guildIds: ["222"], userIds: ["111"] },
    rooms: [],
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withGuilds,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.channels.discord.allowFrom).toStrictEqual(["111"]);
  expect(rendered.channels.discord.guilds["222"]?.requireMention).toBe(true);
  expect(rendered.channels.discord.guilds["222"]?.users).toStrictEqual(["111"]);
  expect(rendered.commands.ownerAllowFrom).toStrictEqual(["discord:111"]);
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
});

test("renders Discord room mention rules and voice.agentSession", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const withRooms: LoadedFleet = {
    allowlist: { guildIds: ["1015100446660100199"], userIds: ["397451338176266240"] },
    rooms: [
      {
        guildId: "1015100446660100199",
        channelId: "1538599995589005333",
        requireMention: false,
      },
      {
        guildId: "1015100446660100199",
        channelId: "1015100447150837822",
        requireMention: true,
      },
    ],
    voiceSessionTarget: "channel:1015100447150837822",
    commands: fleet.commands,
    bots: fleet.bots,
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withRooms,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.channels.discord.guilds["1015100446660100199"]?.channels).toStrictEqual({
    "1538599995589005333": { enabled: true, requireMention: false },
    "1015100447150837822": { enabled: true, requireMention: true },
    "*": { enabled: true, requireMention: true },
  });
  expect(rendered.channels.discord.voice.agentSession).toStrictEqual({
    mode: "target",
    target: "channel:1015100447150837822",
  });
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
});
