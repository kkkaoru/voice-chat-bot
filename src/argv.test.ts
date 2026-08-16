// Runs with bun.

import { parseMode } from "./argv.ts";

test("accepts serve", () => {
  expect(parseMode("serve")).toBe("serve");
});

test("accepts prepare", () => {
  expect(parseMode("prepare")).toBe("prepare");
});

test("rejects missing mode", () => {
  expect(() => {
    parseMode(undefined);
  }).toThrow("Usage: bun src/main.ts serve|prepare");
});

test("rejects unknown mode", () => {
  expect(() => {
    parseMode("deploy");
  }).toThrow("Usage: bun src/main.ts serve|prepare");
});
