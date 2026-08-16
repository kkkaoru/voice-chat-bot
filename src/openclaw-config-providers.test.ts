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
  expect(rendered.models.providers["ollama-cloud"].baseUrl).toBe("https://ollama.com/v1");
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
