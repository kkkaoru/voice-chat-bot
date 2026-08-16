// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("renders keyed agents.entries from the shipped Hana fleet", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.channels.discord.enabled).toBe(true);
  expect(rendered.channels.discord.voice.enabled).toBe(true);
  expect(rendered.channels.discord.voice.mode).toBe("stt-tts");
  expect(rendered.channels.discord.groupPolicy).toBe("allowlist");
  expect(rendered.channels.discord.dmPolicy).toBe("allowlist");
  expect(rendered.channels.discord.commands.native).toBe(true);
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
  expect(rendered.channels.discord.accounts.hana?.token.id).toBe("DISCORD_BOT_TOKEN_OPENCLAW_HANA");
  expect(rendered.agents.entries.hana?.workspace).toBe("/home/node/.openclaw/workspace/hana");
  expect(rendered.agents.entries.hana?.identity.name).toBe("スピキ");
  expect(rendered.agents.defaults.model.primary).toBe("ollama-cloud/deepseek-v4-flash");
  expect(rendered.agents.defaults.thinkingDefault).toBe("off");
  expect(rendered.agents.entries.hana?.thinkingDefault).toBe("off");
  expect(rendered.channels.discord.voice.captureSilenceGraceMs).toBe(300);
  expect(rendered.tts.mode).toBe("all");
  expect(rendered.tts.providers["fish-audio"].latency).toBe("balanced");
  expect(rendered.tools.alsoAllow).toStrictEqual(["message"]);
  expect(rendered.tools.deny).toStrictEqual([
    "exec",
    "process",
    "browser",
    "web_search",
    "web_fetch",
    "nodes",
    "cron",
    "gateway",
    "sessions_spawn",
    "apply_patch",
    "edit",
    "write",
    "read",
  ]);
  expect(rendered.tools.loopDetection.enabled).toBe(true);
  expect(rendered.channels.discord.historyLimit).toBe(50);
  expect(rendered.messages.groupChat.historyLimit).toBe(50);
  expect(rendered.models.providers["ollama-cloud"].apiKey.id).toBe("OLLAMA_API_KEY");
  expect(rendered.models.providers["ollama-cloud"].baseUrl).toBe("https://ollama.com/v1");
  expect(rendered.plugins.allow).toStrictEqual(["groq", "fish-audio", "discord", "ollama"]);
  expect(rendered.tools.media.models[0]?.provider).toBe("groq");
  expect(rendered.tools.media.models[0]?.model).toBe("whisper-large-v3-turbo");
  expect(rendered.tts.provider).toBe("fish-audio");
  expect(rendered.tts.providers["fish-audio"].model).toBe("s2.1-pro-free");
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(
    rendered.channels.discord.accounts.hana?.voice.tts.providers["fish-audio"].speakerVoiceId,
  ).toBe("3dac2f5a837d43458d87918ef24b344d");
  expect(rendered.channels.discord.voice.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(rendered.bindings).toStrictEqual([
    { agentId: "hana", match: { channel: "discord", accountId: "hana" } },
  ]);
});

test("keeps Hana speaker voice when Discord is disabled", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {},
  });
  expect(rendered.channels.discord.enabled).toBe(false);
  expect(rendered.channels.discord.accounts).toStrictEqual({});
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
});

test("keeps official keyed agents.entries for native OpenClaw 2026.7.2", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {},
  });
  expect(rendered.agents.entries.hana?.identity.name).toBe("スピキ");
  expect(rendered.agents.entries.hana?.tts.providers["fish-audio"].speakerVoiceId).toBe(
    "3dac2f5a837d43458d87918ef24b344d",
  );
  expect(rendered.agents.defaults.model.primary).toBe("ollama-cloud/deepseek-v4-flash");
  expect(rendered.tools.media.models[0]?.provider).toBe("groq");
});

test("lets Hana use Discord actions without exec or file tools", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {
      DISCORD_BOT_TOKEN_OPENCLAW_HANA: "openclaw-hana",
    },
  });
  expect(rendered.tools.alsoAllow).toStrictEqual(["message"]);
  expect(rendered.tools.deny).toStrictEqual([
    "exec",
    "process",
    "browser",
    "web_search",
    "web_fetch",
    "nodes",
    "cron",
    "gateway",
    "sessions_spawn",
    "apply_patch",
    "edit",
    "write",
    "read",
  ]);
  expect(rendered.tools.loopDetection.enabled).toBe(true);
  expect(rendered.channels.discord.commands.nativeSkills).toBe(true);
  expect(rendered.channels.discord.historyLimit).toBe(50);
  expect(rendered.messages.groupChat.historyLimit).toBe(50);
  expect(rendered.channels.discord.actions).toStrictEqual({
    reactions: true,
    messages: true,
    threads: true,
    pins: true,
    polls: true,
    search: true,
    memberInfo: true,
    roleInfo: true,
    channelInfo: true,
    channels: true,
    voiceStatus: true,
    events: true,
    stickers: true,
    emojiUploads: true,
    stickerUploads: true,
    permissions: true,
    roles: true,
    moderation: true,
    presence: true,
  });
  expect(rendered.tts.providers["fish-audio"].model).toBe("s2.1-pro-free");
});
