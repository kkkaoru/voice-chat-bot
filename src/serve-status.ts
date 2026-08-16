// Runs with bun.

import type { ReadyState } from "./ready-state.ts";

export function formatServeStatus(ready: ReadyState): string {
  return `${ready.status}: ${ready.message}; bots=${String(ready.botCount)}\n`;
}
