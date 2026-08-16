// Runs with bun.

import type { Allowlist } from "./allowlist.ts";
import type { BotProfile } from "./bot-profile.ts";

interface HermesEnvFile {
  botId: string;
  envText: string;
}

interface RenderHermesEnvInput {
  bot: BotProfile;
  allowlist: Allowlist;
  discordToken: string;
}

const DISCORD_TOKEN_KEY: string = "DISCORD_BOT_TOKEN";
const DISCORD_USERS_KEY: string = "DISCORD_ALLOWED_USERS";
const DISCORD_ALLOW_BOTS_KEY: string = "DISCORD_ALLOW_BOTS";
const DISCORD_ALLOW_BOTS_NONE: string = "none";
const DISCORD_REQUIRE_MENTION_KEY: string = "DISCORD_REQUIRE_MENTION";
const DISCORD_REQUIRE_MENTION_VALUE: string = "true";

export type { HermesEnvFile, RenderHermesEnvInput };

export function renderHermesEnvFile(input: RenderHermesEnvInput): HermesEnvFile {
  const users: string = input.allowlist.userIds.join(",");
  const envText: string = [
    `${DISCORD_TOKEN_KEY}=${input.discordToken}`,
    `${DISCORD_USERS_KEY}=${users}`,
    `${DISCORD_ALLOW_BOTS_KEY}=${DISCORD_ALLOW_BOTS_NONE}`,
    `${DISCORD_REQUIRE_MENTION_KEY}=${DISCORD_REQUIRE_MENTION_VALUE}`,
    "",
  ].join("\n");
  return {
    botId: input.bot.id,
    envText,
  };
}

export function renderHermesConfigYaml(bot: BotProfile): string {
  return [
    "stt:",
    "  enabled: true",
    "  provider: local",
    "  local:",
    "    model: base",
    "tts:",
    `  provider: ${bot.voice.hermes.provider}`,
    `  ${bot.voice.hermes.provider}:`,
    `    voice: ${bot.voice.hermes.speakerVoice}`,
    "discord:",
    "  require_mention: true",
    "  allow_bots: none",
    "  voice_channel_inactivity_timeout_seconds: 0",
    "group_sessions_per_user: true",
    "",
  ].join("\n");
}
