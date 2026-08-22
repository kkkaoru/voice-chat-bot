import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import {
  cancelLeadingOtherMentionOutbound,
  silenceLeadingOtherMention,
} from "../../src/mention-prefix-gate.ts";

interface AgentReplyEvent {
  cleanedBody?: unknown;
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  channelId?: unknown;
  context?: unknown;
}

interface AgentReplyContext {
  channelId?: unknown;
  sessionKey?: unknown;
  pluginConfig?: unknown;
}

interface MessageSendingEvent {
  content?: unknown;
}

interface MessageSendingContext {
  channelId?: unknown;
  sessionKey?: unknown;
}

interface PluginApi {
  pluginConfig?: unknown;
  on: (
    hook: "before_agent_reply" | "message_sending",
    handler: (
      event: AgentReplyEvent & MessageSendingEvent,
      ctx: AgentReplyContext & MessageSendingContext,
    ) => { handled?: boolean; cancel?: boolean } | undefined,
  ) => void;
}

export default definePluginEntry({
  id: "skip-leading-other-mention",
  name: "Skip leading mentions of other Discord users",
  register(api) {
    const pluginApi: PluginApi = api;
    pluginApi.on("before_agent_reply", (event, ctx) =>
      silenceLeadingOtherMention(event, {
        channelId: event.channelId ?? ctx.channelId,
        sessionKey: ctx.sessionKey,
        pluginConfig: pluginApi.pluginConfig ?? ctx.pluginConfig,
      }),
    );
    pluginApi.on("message_sending", (event, ctx) =>
      typeof event.content === "string"
        ? cancelLeadingOtherMentionOutbound({
            content: event.content,
            sessionKey: ctx.sessionKey,
            channelId: ctx.channelId,
          })
        : undefined,
    );
  },
});
