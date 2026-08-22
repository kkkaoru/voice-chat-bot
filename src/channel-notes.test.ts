// Runs with bun.

import {
  extractChannelIds,
  foldChannelSummary,
  formatChannelNotesLookup,
  isChannelLookupPrompt,
  lastMessageText,
  lookupChannelNotes,
  parseChannelNotes,
  recordChannelTurn,
  serializeChannelNotes,
  topicFromUserText,
} from "./channel-notes.ts";

test("detects a forum or channel lookup prompt", () => {
  expect(isChannelLookupPrompt("フォーラムで何話した?")).toBe(true);
  expect(isChannelLookupPrompt("他のチャンネルの話")).toBe(true);
  expect(isChannelLookupPrompt("こんにちは")).toBe(false);
});

test("extracts channel mentions and snowflakes", () => {
  expect(extractChannelIds("見て <#444444444444444444> と 555555555555555555")).toStrictEqual([
    "444444444444444444",
    "555555555555555555",
  ]);
});

test("builds a topic without mention tokens", () => {
  expect(topicFromUserText("<@111111111111111111> 天気どう?")).toBe("天気どう?");
  expect(topicFromUserText("@OtherUser 天気どう?")).toBe("天気どう?");
});

test("folds a new topic into a bounded one-line summary", () => {
  expect(foldChannelSummary("", "チケットまだある?")).toBe("チケットまだある?");
  expect(foldChannelSummary("古い話", "チケットまだある?")).toBe("チケットまだある? / 古い話");
});

test("keeps a folded summary within 120 characters", () => {
  expect(
    foldChannelSummary(
      "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "ab",
    ),
  ).toBe(
    "ab / xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  );
});

test("returns an empty notes file when nothing is stored", () => {
  expect(parseChannelNotes(undefined)).toStrictEqual({ notes: [] });
});

test("reads a legacy topics array as one clipped summary", () => {
  expect(
    parseChannelNotes(`{
  "notes": [
    {
      "channelId": "444444444444444444",
      "kind": "forum",
      "name": "board",
      "topics": ["チケットの話", "古い話"]
    }
  ]
}
`),
  ).toStrictEqual({
    notes: [
      {
        channelId: "444444444444444444",
        kind: "forum",
        name: "board",
        summary: "チケットの話 / 古い話",
      },
    ],
  });
});

test("serializes a single summary per channel", () => {
  expect(
    serializeChannelNotes({
      notes: [
        {
          channelId: "444444444444444444",
          kind: "forum",
          name: "board",
          summary: "チケットの話 / 古い話",
          parentId: "555555555555555555",
        },
      ],
    }),
  ).toBe(`{
  "notes": [
    {
      "channelId": "444444444444444444",
      "kind": "forum",
      "name": "board",
      "summary": "チケットの話 / 古い話",
      "parentId": "555555555555555555"
    }
  ]
}
`);
});

test("does not format notes for small talk", () => {
  expect(
    formatChannelNotesLookup(
      {
        notes: [
          {
            channelId: "444444444444444444",
            kind: "text",
            name: "room",
            summary: "天気の話",
          },
        ],
      },
      "こんにちは",
    ),
  ).toBeUndefined();
});

test("formats a compact one-line index when the prompt asks about forums", () => {
  expect(
    formatChannelNotesLookup(
      {
        notes: [
          {
            channelId: "444444444444444444",
            kind: "forum",
            name: "board",
            summary: "チケットの話 / 古い話",
          },
        ],
      },
      "フォーラムで何話した?",
    ),
  ).toBe(
    "Saved Discord channel and forum notes. Use these only for this lookup. Then call the message tool if you need the actual messages.\nforum 444444444444444444 #board チケットの話 / 古い話",
  );
});

test("formats only the requested channel summary", () => {
  expect(
    formatChannelNotesLookup(
      {
        notes: [
          {
            channelId: "444444444444444444",
            kind: "text",
            name: "room",
            summary: "天気の話",
          },
          {
            channelId: "555555555555555555",
            kind: "forum",
            name: "board",
            summary: "チケットの話",
          },
        ],
      },
      "channel 555555555555555555",
    ),
  ).toBe(
    "Saved notes for the requested Discord channel or forum. Use the message tool if you need the actual messages.\nforum 555555555555555555 #board チケットの話",
  );
});

test("records a forum turn by rewriting the stored summary", async () => {
  const written: string[] = [];
  expect(
    await recordChannelTurn(
      {
        channelId: "444444444444444444",
        userText: "チケットまだある?",
        assistantText: "あるよ",
        meta: { kind: "forum", name: "board", parentId: "555555555555555555" },
      },
      {
        readNotes: async () => `{
  "notes": [
    {
      "channelId": "444444444444444444",
      "kind": "forum",
      "name": "board",
      "summary": "古い話",
      "parentId": "555555555555555555"
    }
  ]
}
`,
        writeNotes: async (text: string) => {
          written.push(text);
        },
      },
    ),
  ).toStrictEqual({
    notes: [
      {
        channelId: "444444444444444444",
        kind: "forum",
        name: "board",
        summary: "チケットまだある? / 古い話",
        parentId: "555555555555555555",
      },
    ],
  });
  expect(written).toStrictEqual([
    `{
  "notes": [
    {
      "channelId": "444444444444444444",
      "kind": "forum",
      "name": "board",
      "summary": "チケットまだある? / 古い話",
      "parentId": "555555555555555555"
    }
  ]
}
`,
  ]);
});

test("does not record a silent user turn", async () => {
  expect(
    await recordChannelTurn(
      {
        channelId: "444444444444444444",
        userText: "   ",
        assistantText: "hi",
      },
      {
        readNotes: async () => undefined,
        writeNotes: async () => {
          throw new Error("silent turns must not write");
        },
      },
    ),
  ).toBeUndefined();
});

test("does not record when the assistant stayed silent", async () => {
  expect(
    await recordChannelTurn(
      {
        channelId: "444444444444444444",
        userText: "天気どう?",
        assistantText: "",
      },
      {
        readNotes: async () => undefined,
        writeNotes: async () => {
          throw new Error("silent assistant turns must not write");
        },
      },
    ),
  ).toBeUndefined();
});

test("looks up notes only for a lookup prompt", async () => {
  expect(
    await lookupChannelNotes(
      { prompt: "フォーラムで何話した?" },
      {
        readNotes: async () => `{
  "notes": [
    {
      "channelId": "444444444444444444",
      "kind": "forum",
      "name": "board",
      "summary": "チケットの話"
    }
  ]
}
`,
        writeNotes: async () => {
          throw new Error("lookup must not write");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Saved Discord channel and forum notes. Use these only for this lookup. Then call the message tool if you need the actual messages.\nforum 444444444444444444 #board チケットの話",
  });
});

test("reads the last user and assistant texts from session messages", () => {
  expect(
    lastMessageText(
      [
        { role: "user", content: "古い" },
        { role: "assistant", content: [{ type: "text", text: "返事" }] },
        { role: "user", content: "新しい" },
      ],
      "user",
    ),
  ).toBe("新しい");
  expect(
    lastMessageText(
      [
        { role: "user", content: "古い" },
        { role: "assistant", content: [{ type: "text", text: "返事" }] },
        { role: "user", content: "新しい" },
      ],
      "assistant",
    ),
  ).toBe("返事");
});
