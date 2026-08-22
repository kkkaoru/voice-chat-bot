// Runs with bun.

import { rewriteTextWithoutFishTags, stripFishEmotionTags } from "./strip-fish-emotion-tags.ts";

test("removes a leading happy tag from Discord text", () => {
  expect(stripFishEmotionTags("[happy]今日は晴れだよ")).toBe("今日は晴れだよ");
});

test("removes every Fish S2 emotion tag from Discord text", () => {
  expect(
    stripFishEmotionTags(
      "[happy][sad][angry][excited][calm][nervous][confident][surprised][satisfied][delighted][scared][worried][upset][frustrated][depressed][empathetic][embarrassed][disgusted][moved][proud][relaxed][grateful][curious][sarcastic]本文",
    ),
  ).toBe("本文");
});

test("removes OpenClaw tts directive markup from Discord text", () => {
  expect(stripFishEmotionTags("[[tts:emotion=happy]]こんにちは")).toBe("こんにちは");
});

test("does not strip ordinary square words that are not Fish tags", () => {
  expect(stripFishEmotionTags("[note]残してね")).toBe("[note]残してね");
});

test("posts OpenClaw compaction failure notices without rewriting", () => {
  expect(
    rewriteTextWithoutFishTags({
      content:
        "⚠️ Auto-compaction could not recover this turn. I kept this conversation mapped to the current session. Please try again, use /compact, or use /new to start a fresh session.\n\nTry starting a fresh session or using a model with a larger context window.",
    }),
  ).toBeUndefined();
});

test("rewrites outbound text only when Fish tags are present", () => {
  expect(rewriteTextWithoutFishTags({ content: "[excited]やったー" })).toStrictEqual({
    content: "やったー",
  });
  expect(rewriteTextWithoutFishTags({ content: "タグなし" })).toBeUndefined();
});

test("cancels an empty outbound Discord message", () => {
  expect(rewriteTextWithoutFishTags({ content: "" })).toStrictEqual({
    cancel: true,
  });
});

test("cancels a whitespace-only outbound Discord message", () => {
  expect(rewriteTextWithoutFishTags({ content: "  \n\t" })).toStrictEqual({
    cancel: true,
  });
});

test("cancels an outbound message that is only a Fish tag", () => {
  expect(rewriteTextWithoutFishTags({ content: "[happy]" })).toStrictEqual({
    cancel: true,
  });
});

test("posts OpenClaw empty-reply fallback Discord text as-is", () => {
  expect(
    rewriteTextWithoutFishTags({
      content:
        "No reply was generated for this message. This is usually a temporary model failure - please try again.",
    }),
  ).toBeUndefined();
});

test("strips a Fish tag from OpenClaw empty-reply fallback text without cancelling", () => {
  expect(
    rewriteTextWithoutFishTags({
      content:
        "[happy]No reply was generated for this message. This is usually a temporary model failure - please try again.",
    }),
  ).toStrictEqual({
    content:
      "No reply was generated for this message. This is usually a temporary model failure - please try again.",
  });
});

test("does not cancel a longer message that only quotes the empty-reply fallback", () => {
  expect(
    rewriteTextWithoutFishTags({
      content:
        "No reply was generated for this message. This is usually a temporary model failure - please try again. あとでまた試してね",
    }),
  ).toBeUndefined();
});
