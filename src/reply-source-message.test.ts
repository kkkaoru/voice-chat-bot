// Runs with bun.

import {
  expandReplySourcePrompt,
  formatReplySourceContext,
  parseDiscordReplyScans,
  parseReplySourceMessage,
  promptForReplySource,
  readReplySourceChannelId,
  shouldResolveReplySource,
  type FetchChannelMessageInput,
} from "./reply-source-message.ts";

test("parses message_reference when referenced_message is absent", () => {
  expect(
    parseDiscordReplyScans([
      {
        id: "1539288989343809658",
        content: "<@1488072353828180008> これ何？",
        author: { id: "222222222222222222", bot: false, username: "ignored" },
        attachments: [],
        message_reference: { message_id: "1539283939644932116" },
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539288989343809658",
      referencedMessageId: "1539283939644932116",
    },
  ]);
});

test("hydrates a reply parent when only message_reference is present", async () => {
  const fetched: string[] = [];
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
          },
        ],
        fetchChannelMessage: async (input: FetchChannelMessageInput) => {
          fetched.push(`${input.channelId}:${input.messageId}`);
          return {
            messageId: "1539283939644932116",
            authorId: "111111111111111111",
            isBot: false,
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              },
            ],
            embeds: [],
          };
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments:\n- id=1539283939000000001 filename=image.png url=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
  expect(fetched).toStrictEqual(["1015100447150837822:1539283939644932116"]);
});

test("injects an image-only parent with empty content", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessage: {
              messageId: "1539283939644932116",
              authorId: "111111111111111111",
              isBot: false,
              content: "",
              attachments: [
                {
                  id: "1539283939000000001",
                  filename: "image.png",
                  url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                },
              ],
              embeds: [],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("complete image parent must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments:\n- id=1539283939000000001 filename=image.png url=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("injects text parent content", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539200000000000001",
          },
        ],
        fetchChannelMessage: async () => ({
          messageId: "1539200000000000001",
          authorId: "111111111111111111",
          isBot: false,
          content: "please look at this note",
          attachments: [],
          embeds: [],
        }),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539200000000000001\nauthorId=111111111111111111\nisBot=false\ncontent=please look at this note\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("injects embed fields from a reply parent", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessage: {
              messageId: "1539210000000000001",
              authorId: "111111111111111111",
              isBot: false,
              content: "",
              attachments: [],
              embeds: [
                {
                  title: "Status page",
                  description: "Service is degraded",
                  url: "https://example.com/status",
                  imageUrl: "https://cdn.discordapp.com/embed.png",
                  thumbnailUrl: "https://cdn.discordapp.com/thumb.png",
                },
              ],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("complete embed parent must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539210000000000001\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments: none\nembeds:\n- title=Status page\n  description=Service is degraded\n  url=https://example.com/status\n  image.url=https://cdn.discordapp.com/embed.png\n  thumbnail.url=https://cdn.discordapp.com/thumb.png\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("lists every parent attachment including a zip", () => {
  expect(
    formatReplySourceContext({
      messageId: "1539220000000000001",
      authorId: "111111111111111111",
      isBot: true,
      content: "files",
      attachments: [
        {
          id: "1539220000000000002",
          filename: "image.png",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539220000000000002/image.png",
        },
        {
          id: "1539220000000000003",
          filename: "archive.zip",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539220000000000003/archive.zip",
        },
      ],
      embeds: [],
    }),
  ).toBe(
    "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539220000000000001\nauthorId=111111111111111111\nisBot=true\ncontent=files\nattachments:\n- id=1539220000000000002 filename=image.png url=https://cdn.discordapp.com/attachments/1015100447150837822/1539220000000000002/image.png\n- id=1539220000000000003 filename=archive.zip url=https://cdn.discordapp.com/attachments/1015100447150837822/1539220000000000003/archive.zip\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  );
});

test("does not resolve a greeting that is not a reply", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> こんにちは",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("greeting must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("does not resolve a Discord voice consult", async () => {
  expect(
    shouldResolveReplySource({
      prompt: "こんにちは。",
      channelId: "1015100447150837822",
      messageProvider: "discord-voice",
    }),
  ).toBe(false);
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "こんにちは。",
        channelId: "1015100447150837822",
        messageProvider: "discord-voice",
      },
      {
        listChannelMessages: async () => {
          throw new Error("voice consult must not list Discord messages");
        },
        fetchChannelMessage: async () => {
          throw new Error("voice consult must not fetch Discord messages");
        },
      },
    ),
  ).toBe(undefined);
});

test("does not resolve a Voice join brief", async () => {
  expect(
    shouldResolveReplySource({
      prompt: "Voice join brief. Speak now.",
      channelId: "1015100447150837822",
    }),
  ).toBe(false);
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "Voice join brief. Speak now.",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => {
          throw new Error("voice brief must not list messages");
        },
        fetchChannelMessage: async () => {
          throw new Error("voice brief must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("does not treat a previous Voice join brief as the current turn", () => {
  expect(
    shouldResolveReplySource({
      prompt:
        "Voice join brief. Speak now.\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
      channelId: "1015100447150837822",
    }),
  ).toBe(true);
  expect(
    promptForReplySource({
      prompt: "<@1488072353828180008> これ何？",
      messages: [{ content: "Voice join brief. Speak now." }],
    }),
  ).toBe("<@1488072353828180008> これ何？");
});

test("injects a reply parent when a Voice join brief is only in history", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt:
          "Voice join brief. Speak now.\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
          },
        ],
        fetchChannelMessage: async () => ({
          messageId: "1539283939644932116",
          authorId: "111111111111111111",
          isBot: false,
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
            },
          ],
          embeds: [],
        }),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments:\n- id=1539283939000000001 filename=image.png url=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("does not resolve without a channel id", async () => {
  expect(
    shouldResolveReplySource({
      prompt: "<@1488072353828180008> これ何？",
      channelId: undefined,
    }),
  ).toBe(false);
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: undefined,
      },
      {
        listChannelMessages: async () => {
          throw new Error("missing channel must not list messages");
        },
        fetchChannelMessage: async () => {
          throw new Error("missing channel must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("strips a channel prefix before listing Discord messages", async () => {
  const listed: string[] = [];
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "channel:1015100447150837822",
      },
      {
        listChannelMessages: async (channelId: string) => {
          listed.push(channelId);
          return [
            {
              id: "1539288989343809658",
              referencedMessageId: "1539283939644932116",
            },
          ];
        },
        fetchChannelMessage: async () => ({
          messageId: "1539283939644932116",
          authorId: "111111111111111111",
          isBot: false,
          content: "",
          attachments: [],
          embeds: [],
        }),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
  expect(listed).toStrictEqual(["1015100447150837822"]);
});

test("reads a channel id from a Discord session key", () => {
  expect(
    readReplySourceChannelId({
      sessionKey: "agent:hana:discord:channel:1015100447150837822",
    }),
  ).toBe("1015100447150837822");
});

test("reads a channel id from a channel prefix", () => {
  expect(readReplySourceChannelId({ channelId: "channel:1015100447150837822" })).toBe(
    "1015100447150837822",
  );
});

test("uses the marked current prompt for reply source lookup", () => {
  expect(
    promptForReplySource({
      prompt: "old leftover\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
      messages: [{ content: "older session text" }],
    }),
  ).toBe("old leftover\n[Current message - respond to this]\n<@1488072353828180008> これ何？");
});

test("returns undefined when the reply parent cannot be fetched", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
          },
        ],
        fetchChannelMessage: async () => undefined,
      },
    ),
  ).toBeUndefined();
});

test("returns undefined when listing channel messages fails", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => {
          throw new Error("discord down");
        },
        fetchChannelMessage: async () => {
          throw new Error("failed list must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("skips a reply whose parent is in another channel", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
            referencedChannelId: "1538599995589005333",
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("cross-channel reply must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("parses author id without storing a username", () => {
  expect(
    parseReplySourceMessage({
      id: "1539283939644932116",
      content: "",
      author: {
        id: "111111111111111111",
        username: "ignored-name",
        global_name: "Ignored Display",
        bot: false,
      },
      attachments: [
        {
          id: "1539283939000000001",
          filename: "image.png",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
          content_type: "image/png",
        },
      ],
      embeds: [],
    }),
  ).toStrictEqual({
    messageId: "1539283939644932116",
    authorId: "111111111111111111",
    isBot: false,
    content: "",
    attachments: [
      {
        id: "1539283939000000001",
        filename: "image.png",
        url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      },
    ],
    embeds: [],
  });
});

test("parses embed title description url image and thumbnail", () => {
  expect(
    parseReplySourceMessage({
      id: "1539210000000000001",
      content: "shared",
      author: { id: "111111111111111111", bot: true },
      attachments: [],
      embeds: [
        {
          title: "Status page",
          description: "Service is degraded",
          url: "https://example.com/status",
          image: { url: "https://cdn.discordapp.com/embed.png" },
          thumbnail: { url: "https://cdn.discordapp.com/thumb.png" },
        },
        { color: 123 },
      ],
    }),
  ).toStrictEqual({
    messageId: "1539210000000000001",
    authorId: "111111111111111111",
    isBot: true,
    content: "shared",
    attachments: [],
    embeds: [
      {
        title: "Status page",
        description: "Service is degraded",
        url: "https://example.com/status",
        imageUrl: "https://cdn.discordapp.com/embed.png",
        thumbnailUrl: "https://cdn.discordapp.com/thumb.png",
      },
    ],
  });
});

test("skips malformed Discord reply payloads", () => {
  expect(parseDiscordReplyScans({ id: "1539288989343809658" })).toStrictEqual([]);
  expect(parseDiscordReplyScans(["bad", null])).toStrictEqual([]);
  expect(
    parseDiscordReplyScans([
      { content: "no id" },
      {
        id: "1539288989343809658",
        referenced_message: { content: "missing author id" },
        message_reference: { channel_id: "1015100447150837822" },
      },
      {
        id: "1539288989343809659",
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539288989343809658",
    },
    {
      id: "1539288989343809659",
    },
  ]);
  expect(
    parseReplySourceMessage({ id: "1539283939644932116", author: { bot: false } }),
  ).toBeUndefined();
  expect(parseReplySourceMessage("bad")).toBeUndefined();
});

test("hydrates when referenced_message is present without an author id", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () =>
          parseDiscordReplyScans([
            {
              id: "1539288989343809658",
              referenced_message: { id: "1539283939644932116", content: "incomplete" },
              message_reference: {
                message_id: "1539283939644932116",
                channel_id: "1015100447150837822",
              },
            },
          ]),
        fetchChannelMessage: async () => ({
          messageId: "1539283939644932116",
          authorId: "111111111111111111",
          isBot: false,
          content: "hydrated text",
          attachments: [],
          embeds: [],
        }),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=hydrated text\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("resolves a reply when a channel id is present and the prompt is not a voice brief", () => {
  expect(
    shouldResolveReplySource({
      prompt: "<@1488072353828180008> これ何？",
      channelId: "1015100447150837822",
    }),
  ).toBe(true);
});

test("returns undefined when fetching the reply parent throws", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("discord message fetch down");
        },
      },
    ),
  ).toBeUndefined();
});

test("hydrates when a referenced message is present without an author id", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessageId: "1539283939644932116",
            referencedMessage: {
              messageId: "1539283939644932116",
              authorId: "",
              isBot: false,
              content: "incomplete",
              attachments: [],
              embeds: [],
            },
          },
        ],
        fetchChannelMessage: async () => ({
          messageId: "1539283939644932116",
          authorId: "111111111111111111",
          isBot: false,
          content: "completed after hydrate",
          attachments: [],
          embeds: [],
        }),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539283939644932116\nauthorId=111111111111111111\nisBot=false\ncontent=completed after hydrate\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("ignores malformed attachments and empty embeds", () => {
  expect(
    parseReplySourceMessage({
      id: "1539240000000000001",
      content: 12,
      author: { id: "111111111111111111" },
      attachments: [
        "bad",
        { id: "1539240000000000002" },
        {
          id: "1539240000000000003",
          filename: "notes.txt",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539240000000000003/notes.txt",
        },
      ],
      embeds: "bad",
    }),
  ).toStrictEqual({
    messageId: "1539240000000000001",
    authorId: "111111111111111111",
    isBot: false,
    content: "",
    attachments: [
      {
        id: "1539240000000000003",
        filename: "notes.txt",
        url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539240000000000003/notes.txt",
      },
    ],
    embeds: [],
  });
});

test("reads a channel id from hook context", () => {
  expect(
    readReplySourceChannelId({
      context: { channelId: "channel:1015100447150837822" },
    }),
  ).toBe("1015100447150837822");
});

test("returns undefined when the channel history is empty", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [],
        fetchChannelMessage: async () => {
          throw new Error("empty history must not hydrate");
        },
      },
    ),
  ).toBeUndefined();
});

test("formats an embed image pbs URL to the query form that fetches", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008>",
        channelId: "1538599995589005333",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539665557404778676",
            referencedMessage: {
              messageId: "1539660000000000001",
              authorId: "111111111111111111",
              isBot: false,
              content: "",
              attachments: [],
              embeds: [
                {
                  imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
                },
              ],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("pbs image embed must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539660000000000001\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments: none\nembeds:\n- image.url=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("formats an embed thumbnail pbs URL to the query form that fetches", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008>",
        channelId: "1538599995589005333",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539665557404778676",
            referencedMessage: {
              messageId: "1539660000000000002",
              authorId: "111111111111111111",
              isBot: false,
              content: "",
              attachments: [],
              embeds: [
                {
                  thumbnailUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
                },
              ],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("pbs thumbnail embed must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539660000000000002\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments: none\nembeds:\n- thumbnail.url=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("appends loaded X status context when the parent content is a status URL", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008>",
        channelId: "1538599995589005333",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539665557404778676",
            referencedMessage: {
              messageId: "1539660000000000003",
              authorId: "111111111111111111",
              isBot: false,
              content: "https://x.com/someuser/status/2089940025878147270",
              attachments: [],
              embeds: [],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("x status parent must not hydrate");
        },
        fetchXStatusHtml: async () =>
          '<meta property="og:title" content="example-author on X / X"/><meta property="og:description" content="example status text"/><meta property="og:image" content="https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large"/>',
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539660000000000003\nauthorId=111111111111111111\nisBot=false\ncontent=https://x.com/someuser/status/2089940025878147270\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.\nX post fetched from the URL in the user message.\nURL: https://x.com/someuser/status/2089940025878147270\nAuthor: example-author on X / X\nText: example status text\nImages:\n- https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nCall the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  });
});

test("appends loaded X status context when an embed url is a twitter status URL", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008>",
        channelId: "1538599995589005333",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539665557404778676",
            referencedMessage: {
              messageId: "1539660000000000004",
              authorId: "111111111111111111",
              isBot: false,
              content: "",
              attachments: [],
              embeds: [
                {
                  url: "https://twitter.com/someuser/status/2089940025878147270",
                  imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
                },
              ],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("twitter embed parent must not hydrate");
        },
        fetchXStatusHtml: async () =>
          '<meta property="og:title" content="example-author on X / X"/><meta property="og:description" content="example status text"/><meta property="og:image" content="https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large"/>',
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539660000000000004\nauthorId=111111111111111111\nisBot=false\ncontent=\nattachments: none\nembeds:\n- url=https://twitter.com/someuser/status/2089940025878147270\n  image.url=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.\nX post fetched from the URL in the user message.\nURL: https://twitter.com/someuser/status/2089940025878147270\nAuthor: example-author on X / X\nText: example status text\nImages:\n- https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nCall the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  });
});

test("still injects canonicalized embed URLs when fetchXStatusHtml is omitted", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008>",
        channelId: "1538599995589005333",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539665557404778676",
            referencedMessage: {
              messageId: "1539660000000000005",
              authorId: "111111111111111111",
              isBot: false,
              content: "https://x.com/someuser/status/2089940025878147270",
              attachments: [],
              embeds: [
                {
                  url: "https://x.com/someuser/status/2089940025878147270",
                  imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
                  thumbnailUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
                },
              ],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("omitted fetcher must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539660000000000005\nauthorId=111111111111111111\nisBot=false\ncontent=https://x.com/someuser/status/2089940025878147270\nattachments: none\nembeds:\n- url=https://x.com/someuser/status/2089940025878147270\n  image.url=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\n  thumbnail.url=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("uses referenced_message id when message_reference is absent", async () => {
  expect(
    await expandReplySourcePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            referencedMessage: {
              messageId: "1539230000000000001",
              authorId: "111111111111111111",
              isBot: false,
              content: "from referenced message only",
              attachments: [],
              embeds: [],
            },
          },
        ],
        fetchChannelMessage: async () => {
          throw new Error("referenced message only must not hydrate");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Discord reply target for this turn. The current user message is a reply to this message.\nmessageId=1539230000000000001\nauthorId=111111111111111111\nisBot=false\ncontent=from referenced message only\nattachments: none\nembeds: none\nTreat this as the source the user is asking about. If a Current Discord image block is also present, use that block for vision.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});
