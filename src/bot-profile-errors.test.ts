// Runs with bun.

import { parseStackCredential, parseStackVoices } from "./bot-profile.ts";

test("rejects non-object voice.json", () => {
  expect(() => {
    parseStackVoices("[]");
  }).toThrow("voice.json must be an object");
});

test("rejects non-object stack credentials", () => {
  expect(() => {
    parseStackCredential("hana", "openclaw");
  }).toThrow("openclaw must be an object");
});
