// Runs with bun.

import { hasAllowlistEntries, isAuthorized } from "./allowlist.ts";

test("empty allowlist is closed", () => {
  expect(hasAllowlistEntries({ guildIds: [], userIds: [] })).toBe(false);
});

test("users without guilds stay closed", () => {
  expect(hasAllowlistEntries({ guildIds: [], userIds: ["111"] })).toBe(false);
});

test("guilds without users stay closed", () => {
  expect(hasAllowlistEntries({ guildIds: ["222"], userIds: [] })).toBe(false);
});

test("both lists populated are open for listed members only", () => {
  expect(hasAllowlistEntries({ guildIds: ["222"], userIds: ["111"] })).toBe(true);
});

test("denies everyone when allowlist is empty", () => {
  expect(
    isAuthorized({
      allowlist: { guildIds: [], userIds: [] },
      userId: "111",
      guildId: "222",
    }),
  ).toBe(false);
});

test("denies unlisted user in listed guild", () => {
  expect(
    isAuthorized({
      allowlist: { guildIds: ["222"], userIds: ["111"] },
      userId: "999",
      guildId: "222",
    }),
  ).toBe(false);
});

test("denies listed user in unlisted guild", () => {
  expect(
    isAuthorized({
      allowlist: { guildIds: ["222"], userIds: ["111"] },
      userId: "111",
      guildId: "999",
    }),
  ).toBe(false);
});

test("allows listed user in listed guild", () => {
  expect(
    isAuthorized({
      allowlist: { guildIds: ["222"], userIds: ["111"] },
      userId: "111",
      guildId: "222",
    }),
  ).toBe(true);
});
