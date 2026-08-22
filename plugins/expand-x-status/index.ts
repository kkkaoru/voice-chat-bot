import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { isDiscordVoiceTurn } from "../../src/discord-voice-turn.ts";
import { expandXStatusPrompt, fetchXStatusHtml } from "../../src/expand-x-status.ts";

interface PromptBuildHookEvent {
  prompt?: unknown;
  body?: unknown;
  text?: unknown;
  messages?: unknown;
  context?: unknown;
}

interface PromptBuildHookContext {
  messageProvider?: unknown;
}

export default definePluginEntry({
  id: "expand-x-status",
  name: "Expand X status URLs before the model turn",
  register(api) {
    api.on(
      "before_prompt_build",
      (event: PromptBuildHookEvent, hookContext: PromptBuildHookContext) =>
        isDiscordVoiceTurn({
          messageProvider: hookContext.messageProvider,
          context: event.context,
        })
          ? undefined
          : expandXStatusPrompt({ prompt: readPrompt(event) }, fetchXStatusHtml),
    );
  },
});

function readPrompt(event: PromptBuildHookEvent): string {
  return [...stringFields(event), ...messageContents(event.messages)].join("\n");
}

function stringFields(event: PromptBuildHookEvent): string[] {
  return [event.prompt, event.body, event.text].filter(
    (value: unknown): value is string => typeof value === "string",
  );
}

function messageContents(messages: unknown): string[] {
  return Array.isArray(messages) ? messages.map(readMessageContent) : [];
}

function readMessageContent(message: unknown): string {
  return hasStringContent(message) ? message.content : "";
}

function hasStringContent(message: unknown): message is { content: string } {
  return (
    typeof message === "object" &&
    message !== null &&
    "content" in message &&
    typeof message.content === "string"
  );
}
