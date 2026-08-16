// Runs with bun.

import { listVoiceCommandMappings, mapVoiceCommand } from "./commands.ts";

test("maps /join to OpenClaw /vc join", () => {
  expect(mapVoiceCommand({ slash: "/join", stack: "openclaw" })).toBe("/vc join");
});

test("maps /leave to OpenClaw /vc leave", () => {
  expect(mapVoiceCommand({ slash: "/leave", stack: "openclaw" })).toBe("/vc leave");
});

test("maps /status to OpenClaw /vc status", () => {
  expect(mapVoiceCommand({ slash: "/status", stack: "openclaw" })).toBe("/vc status");
});

test("keeps native OpenClaw /vc join", () => {
  expect(mapVoiceCommand({ slash: "/vc join", stack: "openclaw" })).toBe("/vc join");
});

test("keeps native OpenClaw /vc leave", () => {
  expect(mapVoiceCommand({ slash: "/vc leave", stack: "openclaw" })).toBe("/vc leave");
});

test("maps /join to Hermes /voice join", () => {
  expect(mapVoiceCommand({ slash: "/join", stack: "hermes" })).toBe("/voice join");
});

test("maps /leave to Hermes /voice leave", () => {
  expect(mapVoiceCommand({ slash: "/leave", stack: "hermes" })).toBe("/voice leave");
});

test("maps /status to Hermes /voice status", () => {
  expect(mapVoiceCommand({ slash: "/status", stack: "hermes" })).toBe("/voice status");
});

test("keeps native Hermes /voice join", () => {
  expect(mapVoiceCommand({ slash: "/voice join", stack: "hermes" })).toBe("/voice join");
});

test("keeps native Hermes /voice leave", () => {
  expect(mapVoiceCommand({ slash: "/voice leave", stack: "hermes" })).toBe("/voice leave");
});

test("rejects unknown OpenClaw command", () => {
  expect(mapVoiceCommand({ slash: "/dance", stack: "openclaw" })).toBe(null);
});

test("rejects unknown Hermes command", () => {
  expect(mapVoiceCommand({ slash: "/dance", stack: "hermes" })).toBe(null);
});

test("lists both stack command mappings", () => {
  expect(listVoiceCommandMappings()).toStrictEqual([
    { slash: "/join", native: "/vc join", stack: "openclaw" },
    { slash: "/leave", native: "/vc leave", stack: "openclaw" },
    { slash: "/status", native: "/vc status", stack: "openclaw" },
    { slash: "/join", native: "/voice join", stack: "hermes" },
    { slash: "/leave", native: "/voice leave", stack: "hermes" },
    { slash: "/status", native: "/voice status", stack: "hermes" },
  ]);
});
