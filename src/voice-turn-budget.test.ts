// Runs with bun.

import { voiceTurnBudget } from "./voice-turn-budget.ts";

test("uses Ollama Cloud voice with Japanese-safe post-speech grace", () => {
  expect(voiceTurnBudget()).toStrictEqual({
    captureSilenceGraceMs: 400,
    voiceModel: "ollama-cloud/deepseek-v4-flash",
    historyLimit: 6,
  });
});
