// Runs with bun.

import type { LoadedFleet } from "./fleet.ts";
import { loadFleetFromDisk } from "./load-disk.ts";
import type { OpenClawConfig } from "./openclaw-config.ts";
import { renderOpenClawConfig } from "./openclaw-config.ts";
import type { RepoPaths } from "./paths.ts";
import { resolveRepoPaths } from "./paths.ts";

const REPO_ROOT: string = `${import.meta.dir}/..`;

test("uses OLLAMA_CLOUD_API_KEY and FISH_AUDIO_API_KEY when those env names are set", () => {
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
      DISCORD_APPLICATION_ID_OPENCLAW_HANA: "1488072353828180008",
      OLLAMA_CLOUD_API_KEY: "ollama-cloud-key",
      FISH_AUDIO_API_KEY: "fish-audio-key",
      GROQ_API_KEY: "groq-key",
    },
  });
  expect(rendered.models.providers["ollama-cloud"].apiKey.id).toBe("OLLAMA_CLOUD_API_KEY");
  expect(rendered.tts.providers["fish-audio"].apiKey.id).toBe("FISH_AUDIO_API_KEY");
  expect(rendered.channels.discord.accounts.hana?.applicationId).toBe("1488072353828180008");
  expect(rendered.tools.media.audio.enabled).toBe(true);
  expect(rendered.models.providers["ollama-cloud"].api).toBe("ollama");
  expect(rendered.models.providers["ollama-cloud"].baseUrl).toBe("https://ollama.com");
  expect(rendered.models.providers["ollama-cloud"].timeoutSeconds).toBe(300);
  expect(rendered.models.providers.ollama).toStrictEqual({
    api: "ollama",
    apiKey: {
      source: "env",
      provider: "default",
      id: "OLLAMA_CLOUD_API_KEY",
    },
    baseUrl: "https://ollama.com",
  });
  expect(rendered.plugins.entries.ollama).toStrictEqual({
    enabled: true,
  });
  expect(rendered.plugins.entries.xai).toStrictEqual({
    enabled: true,
    config: {
      xSearch: {
        enabled: true,
      },
    },
  });
  expect(rendered.plugins.entries["canonicalize-pbs-media"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
  });
  expect(rendered.plugins.entries["skip-leading-other-mention"]?.config).toStrictEqual({
    botUserIds: ["1488072353828180008"],
    botNames: ["スピキ", "sukipi"],
    channelIds: [],
  });
  expect(rendered.plugins.entries["rewrite-outbound-mentions"]).toStrictEqual({
    enabled: true,
    hooks: {
      allowConversationAccess: true,
      allowPromptInjection: false,
    },
    config: {
      cachePath: "/home/openclaw/.openclaw/outbound-mention-cache.json",
      guildIds: [],
      aliases: {
        OtherUser: "111111111111111111",
      },
    },
  });
  expect(rendered.tools.web).toStrictEqual({
    search: {
      enabled: true,
      provider: "ollama",
    },
    fetch: {
      enabled: true,
    },
  });
  expect(rendered.memory.search.enabled).toBe(false);
});

test("omits Fish speakerVoiceId when the voice is default", () => {
  const resolved: RepoPaths = resolveRepoPaths(REPO_ROOT);
  const paths: RepoPaths = {
    ...resolved,
    fleetPath: resolved.fleetExamplePath,
  };
  const fleet: LoadedFleet = loadFleetFromDisk(paths);
  const hana = fleet.bots[0];
  if (hana === undefined) {
    throw new Error("hana missing");
  }
  const withDefaultVoice: LoadedFleet = {
    allowlist: fleet.allowlist,
    rooms: fleet.rooms,
    commands: fleet.commands,
    bots: [
      {
        id: hana.id,
        workspace: hana.workspace,
        stacks: hana.stacks,
        identityName: hana.identityName,
        persona: hana.persona,
        memory: hana.memory,
        voice: {
          openclaw: {
            provider: "fish-audio",
            speakerVoice: "default",
            mode: "stt-tts",
          },
          hermes: hana.voice.hermes,
        },
      },
    ],
  };
  const rendered: OpenClawConfig = renderOpenClawConfig({
    fleet: withDefaultVoice,
    workspacePrefix: "/home/node/.openclaw/workspace",
    env: {},
  });
  expect(rendered.tts.providers["fish-audio"].speakerVoiceId).toBe(undefined);
});

test("binds XAI_API_KEY into the xai plugin only when that env is set", () => {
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
      OLLAMA_API_KEY: "ollama-key",
      FISH_API_KEY: "fish-key",
      GROQ_API_KEY: "groq-key",
      XAI_API_KEY: "xai-test-key",
    },
  });
  expect(rendered.plugins.entries.xai).toStrictEqual({
    enabled: true,
    config: {
      xSearch: {
        enabled: true,
      },
      webSearch: {
        apiKey: {
          source: "env",
          provider: "default",
          id: "XAI_API_KEY",
        },
      },
    },
  });
});
