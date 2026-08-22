// Runs with bun.

import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { rewritePbsMediaBeforeToolCall } from "../../src/canonicalize-pbs-media.ts";

interface BeforeToolCallEvent {
  params?: unknown;
}

interface PluginApi {
  on: (
    hook: "before_tool_call",
    handler: (event: BeforeToolCallEvent) => { params: Record<string, unknown> } | undefined,
  ) => void;
}

export default definePluginEntry({
  id: "canonicalize-pbs-media",
  name: "Canonicalize pbs.twimg.com media URLs before image fetches",
  register(api) {
    const pluginApi: PluginApi = api;
    pluginApi.on("before_tool_call", rewriteBeforeToolCall);
  },
});

function rewriteBeforeToolCall(
  event: BeforeToolCallEvent,
): { params: Record<string, unknown> } | undefined {
  return rewritePbsMediaBeforeToolCall(event.params);
}
