// Runs with bun.

interface MessageSendingEvent {
  content: string;
}

interface MessageSendingResult {
  content?: string;
  cancel?: boolean;
}

const FISH_EMOTION_TAGS: string[] = [
  "happy",
  "sad",
  "angry",
  "excited",
  "calm",
  "nervous",
  "confident",
  "surprised",
  "satisfied",
  "delighted",
  "scared",
  "worried",
  "upset",
  "frustrated",
  "depressed",
  "empathetic",
  "embarrassed",
  "disgusted",
  "moved",
  "proud",
  "relaxed",
  "grateful",
  "curious",
  "sarcastic",
];
const FISH_TAG_PATTERN: RegExp = new RegExp(`\\[(?:${FISH_EMOTION_TAGS.join("|")})\\]`, "gi");
const TTS_DIRECTIVE_PATTERN: RegExp = /\[\[tts:[\s\S]*?\]\]/gi;
const PADDED_NEWLINE_PATTERN: RegExp = /[ \t]+\n/g;
const MULTI_SPACE_PATTERN: RegExp = /[ \t]{2,}/g;

export type { MessageSendingEvent, MessageSendingResult };

export function stripFishEmotionTags(text: string): string {
  const withoutMarkup: string = text
    .replace(FISH_TAG_PATTERN, "")
    .replace(TTS_DIRECTIVE_PATTERN, "");
  return withoutMarkup
    .replace(PADDED_NEWLINE_PATTERN, "\n")
    .replace(MULTI_SPACE_PATTERN, " ")
    .trim();
}

export function rewriteTextWithoutFishTags(
  event: MessageSendingEvent,
): MessageSendingResult | undefined {
  return isSilentOutboundText(event.content)
    ? { cancel: true }
    : rewriteIfTagsChanged(event.content);
}

function isSilentOutboundText(text: string): boolean {
  return stripFishEmotionTags(text).length === 0;
}

function rewriteIfTagsChanged(text: string): MessageSendingResult | undefined {
  const content: string = stripFishEmotionTags(text);
  return content === text ? undefined : { content };
}
