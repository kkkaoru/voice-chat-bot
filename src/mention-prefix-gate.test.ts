// Runs with bun.

import {
  cancelLeadingOtherMentionOutbound,
  isSilentUserMessage,
  leadingAtMentionName,
  leadingUserMentionId,
  shouldSkipLeadingOtherMention,
  silenceLeadingOtherMention,
  startsWithNonBotUserMention,
} from "./mention-prefix-gate.ts";

test("reads a leading user mention id", () => {
  expect(leadingUserMentionId("<@111111111111111111> hello")).toBe("111111111111111111");
});

test("reads a leading nickname mention id", () => {
  expect(leadingUserMentionId("<@!111111111111111111> hello")).toBe("111111111111111111");
});

test("reads a leading mention after whitespace and zero-width space", () => {
  expect(leadingUserMentionId(" \n\u200b<@111111111111111111> hello")).toBe("111111111111111111");
});

test("does not treat a mid-body mention as leading", () => {
  expect(leadingUserMentionId("hello <@111111111111111111>")).toBeUndefined();
});

test("does not treat a role mention as a user mention", () => {
  expect(leadingUserMentionId("<@&333333333333333333> hello")).toBeUndefined();
});

test("does not treat a channel mention as a user mention", () => {
  expect(leadingUserMentionId("<#444444444444444444> hello")).toBeUndefined();
});

test("does not treat @everyone as a snowflake mention", () => {
  expect(leadingUserMentionId("@everyone hello")).toBeUndefined();
});

test("reads a rewritten Discord display-name mention", () => {
  expect(leadingAtMentionName("@OtherUser hello")).toBe("OtherUser");
});

test("reads a rewritten unicode display-name mention", () => {
  expect(leadingAtMentionName("@表示名 hello")).toBe("表示名");
});

test("flags a leading mention of another user", () => {
  expect(
    startsWithNonBotUserMention({
      text: "<@111111111111111111> hello",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(true);
});

test("flags a rewritten leading display-name mention", () => {
  expect(
    startsWithNonBotUserMention({
      text: "@OtherUser hello",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(true);
});

test("does not flag a leading mention of the bot", () => {
  expect(
    startsWithNonBotUserMention({
      text: "<@222222222222222222> 今日空いてる?",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag a rewritten leading mention of the bot", () => {
  expect(
    startsWithNonBotUserMention({
      text: "@スピキ 今日空いてる?",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag a rewritten leading mention of the Discord username", () => {
  expect(
    startsWithNonBotUserMention({
      text: "@sukipi 今日空いてる?",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag a rewritten leading Discord username mention ignoring case", () => {
  expect(
    startsWithNonBotUserMention({
      text: "@Sukipi 今日空いてる?",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag a mid-body mention of another user", () => {
  expect(
    startsWithNonBotUserMention({
      text: "この件 <@111111111111111111> にも共有して",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag a mid-body rewritten mention", () => {
  expect(
    startsWithNonBotUserMention({
      text: "この件 @OtherUser にも共有して",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("does not flag @everyone at the start", () => {
  expect(
    startsWithNonBotUserMention({
      text: "@everyone hello",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
    }),
  ).toBe(false);
});

test("treats empty and whitespace-only prompts as silent", () => {
  expect(isSilentUserMessage("")).toBe(true);
  expect(isSilentUserMessage("  \n\u200b")).toBe(true);
});

test("does not treat custom emoji or spoken text as silent", () => {
  expect(isSilentUserMessage("<:wave:555555555555555555>")).toBe(false);
  expect(isSilentUserMessage("こんにちは")).toBe(false);
});

test("skips only on a no-mention channel when the message starts with another user", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "<@111111111111111111> hello",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(true);
});

test("skips a rewritten display-name mention even with a channel: prefix", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@OtherUser hello",
      channelId: "channel:444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(true);
});

test("still replies when another user is mentioned after the first words", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "この件 @OtherUser にも共有して",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
});

test("still replies when the first mention is the bot and another user follows", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "<@222222222222222222> <@111111111111111111> 見て",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
});

test("still replies on a no-mention channel when the first mention is the Discord username", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@sukipi 今日空いてる?",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
});

test("does not skip a mention-required channel even when the message starts with another user", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@OtherUser hello",
      channelId: "666666666666666666",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
});

test("reads the channel id from the session key when the event has none", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        sessionKey: "agent:hana:discord:channel:444444444444444444",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("silences a rewritten other-user mention without a user-facing block message", () => {
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "@OtherUser hello",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("does not silence an empty inbound prompt", () => {
  expect(
    silenceLeadingOtherMention({ prompt: "   " }, { channelId: "444444444444444444" }),
  ).toBeUndefined();
});

test("does not silence a prompt that is only envelope whitespace", () => {
  expect(
    silenceLeadingOtherMention({ cleanedBody: "[Current message - respond to this]\n  \n" }, {}),
  ).toBeUndefined();
});

test("does not silence an empty cleanedBody when no later text exists", () => {
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toBeUndefined();
});

test("does not silence a whitespace-only cleanedBody", () => {
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "  \n\u200b",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toBeUndefined();
});

test("does not skip a mention-only bot snowflake on a gated channel", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "<@222222222222222222>",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "<@222222222222222222>",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toBeUndefined();
});

test("does not skip a mention-only rewritten Discord username on a gated channel", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@sukipi",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "@sukipi",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toBeUndefined();
});

test("does not skip a mention-only rewritten bot display name on a gated channel", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@スピキ",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(false);
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "@スピキ",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toBeUndefined();
});

test("still skips a leading other-user mention on a gated channel", () => {
  expect(
    shouldSkipLeadingOtherMention({
      text: "@OtherUser hello",
      channelId: "444444444444444444",
      botUserIds: ["222222222222222222"],
      botNames: ["スピキ", "sukipi"],
      channelIds: ["444444444444444444"],
    }),
  ).toBe(true);
});

test("falls through an empty cleanedBody to a later other-user prompt", () => {
  expect(
    silenceLeadingOtherMention(
      {
        cleanedBody: "",
        prompt: "@OtherUser hello",
        channelId: "444444444444444444",
      },
      {
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("reads plugin config from the nested entries.config object OpenClaw may pass", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        channelId: "channel:444444444444444444",
        pluginConfig: {
          enabled: true,
          config: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("silences a raw snowflake mention of another user", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: "<@111111111111111111> hello",
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      { channelId: "444444444444444444" },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("silences a rewritten display-name mention after a sender prefix", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: "[Current message - respond to this]\nSender: @表示名 hello",
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      { channelId: "444444444444444444" },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("does not silence a no-mention-channel run with a mid-body user mention", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: "この件 <@111111111111111111> にも共有して",
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      { channelId: "444444444444444444" },
    ),
  ).toBeUndefined();
});

test("does not silence a rewritten leading Discord username mention of the bot", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: "@sukipi 今日空いてる?",
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      { channelId: "444444444444444444" },
    ),
  ).toBeUndefined();
});

test("reads plugin config from the hook context when the event context is empty", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        channelId: "444444444444444444",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("still silences a rewritten other-user mention when botNames is omitted", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        channelId: "444444444444444444",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          channelIds: ["444444444444444444"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
});

test("does not silence a spoken prompt when the channel id is missing", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: "@OtherUser hello",
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      {},
    ),
  ).toBeUndefined();
});

test("does not silence when the prompt is not a string", () => {
  expect(
    silenceLeadingOtherMention(
      {
        prompt: 12,
        context: {
          pluginConfig: {
            botUserIds: ["222222222222222222"],
            botNames: ["スピキ", "sukipi"],
            channelIds: ["444444444444444444"],
          },
        },
      },
      { channelId: "444444444444444444" },
    ),
  ).toBeUndefined();
});

test("cancels the empty-reply fallback after skipping a leading other mention", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        sessionKey: "agent:hana:discord:channel:777777777777777777",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["777777777777777777"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
  expect(
    cancelLeadingOtherMentionOutbound({
      content:
        "No reply was generated for this message. This is usually a temporary model failure - please try again.",
      sessionKey: "agent:hana:discord:channel:777777777777777777",
    }),
  ).toStrictEqual({
    cancel: true,
  });
});

test("cancels NO_REPLY after skipping a leading other mention then still cancels the fallback", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "<@111111111111111111> hello" },
      {
        sessionKey: "agent:hana:discord:channel:888888888888888888",
        channelId: "888888888888888888",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["888888888888888888"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
  expect(
    cancelLeadingOtherMentionOutbound({
      content: "NO_REPLY",
      sessionKey: "agent:hana:discord:channel:888888888888888888",
    }),
  ).toStrictEqual({
    cancel: true,
  });
  expect(
    cancelLeadingOtherMentionOutbound({
      content:
        "No reply was generated for this message. This is usually a temporary model failure - please try again.",
      sessionKey: "agent:hana:discord:channel:888888888888888888",
    }),
  ).toStrictEqual({
    cancel: true,
  });
});

test("does not cancel the empty-reply fallback when the leading mention was not skipped", () => {
  expect(
    cancelLeadingOtherMentionOutbound({
      content:
        "No reply was generated for this message. This is usually a temporary model failure - please try again.",
      sessionKey: "agent:hana:discord:channel:999999999999999999",
    }),
  ).toBeUndefined();
});

test("does not cancel a character reply after skipping a leading other mention", () => {
  expect(
    silenceLeadingOtherMention(
      { prompt: "@OtherUser hello" },
      {
        sessionKey: "agent:hana:discord:channel:666666666666666661",
        pluginConfig: {
          botUserIds: ["222222222222222222"],
          botNames: ["スピキ", "sukipi"],
          channelIds: ["666666666666666661"],
        },
      },
    ),
  ).toStrictEqual({
    handled: true,
  });
  expect(
    cancelLeadingOtherMentionOutbound({
      content: "えへへ、かおるちゃん",
      sessionKey: "agent:hana:discord:channel:666666666666666661",
    }),
  ).toBeUndefined();
});
