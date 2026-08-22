// Runs with bun.

import { parseFleetFile } from "./fleet.ts";

test("rejects a non-object fleet", () => {
  expect(() => {
    parseFleetFile("[]");
  }).toThrow("fleet.json must be an object");
});

test("rejects a missing allowlist", () => {
  expect(() => {
    parseFleetFile('{"bots":[]}');
  }).toThrow("fleet.json allowlist must be an object");
});

test("rejects a missing bots array", () => {
  expect(() => {
    parseFleetFile('{"allowlist":{"guildIds":[],"userIds":[]}}');
  }).toThrow("fleet.json bots must be an array");
});

test("rejects a non-object bot entry", () => {
  expect(() => {
    parseFleetFile('{"allowlist":{"guildIds":[],"userIds":[]},"bots":["hana"]}');
  }).toThrow("fleet.json bots[0] must be an object");
});

test("rejects an empty voiceSessionTarget", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"rooms":[],"voiceSessionTarget":"","bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json voiceSessionTarget must be a non-empty string");
});

test("rejects a non-array rooms field", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"rooms":{},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json rooms must be an array");
});

test("rejects a non-object mentionAliases field", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":[],"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json mentionAliases must be an object");
});

test("rejects a mentionAliases handle that starts with at", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{"@OtherUser":"111111111111111111"},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json mentionAliases handle must not start with @");
});

test("rejects an empty mentionAliases handle", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{"":"111111111111111111"},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json mentionAliases handle must be a non-empty string");
});

test("rejects an empty mentionAliases user id", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{"OtherUser":""},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json mentionAliases.OtherUser must be a non-empty string");
});

test("rejects a non-string mentionAliases user id", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"mentionAliases":{"OtherUser":111111111111111111},"bots":[{"id":"hana","workspace":"config/bots/hana","stacks":{"openclaw":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_OPENCLAW_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_OPENCLAW_HANA"},"hermes":{"accountId":"hana","tokenEnv":"DISCORD_BOT_TOKEN_HERMES_HANA","applicationIdEnv":"DISCORD_APPLICATION_ID_HERMES_HANA"}}}]}',
    );
  }).toThrow("fleet.json mentionAliases.OtherUser must be a non-empty string");
});

test("rejects a bot without stacks", () => {
  expect(() => {
    parseFleetFile(
      '{"allowlist":{"guildIds":[],"userIds":[]},"bots":[{"id":"hana","workspace":"config/bots/hana"}]}',
    );
  }).toThrow("fleet.json bots[0].stacks must be an object");
});
