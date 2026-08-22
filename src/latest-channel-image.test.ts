// Runs with bun.

import { hashImageBytes } from "./custom-emoji.ts";
import {
  currentMessageHasInboundImage,
  currentMessageText,
  expandLatestChannelImagePrompt,
  formatLatestChannelImageContext,
  isBareMentionCue,
  isImageAttachment,
  lookupCachedImageDescription,
  parseDiscordChannelMessages,
  parseImageDescriptionCache,
  promptForLatestChannelImage,
  readLatestImageChannelId,
  refersToLatestImage,
  selectLatestChannelImage,
  serializeImageDescriptionCache,
  shouldResolveLatestChannelImage,
  stripMessageMentions,
} from "./latest-channel-image.ts";

test("detects これ何 as an image follow-up", () => {
  expect(refersToLatestImage("<@1488072353828180008> これ何？")).toBe(true);
});

test("detects この画像 as an image follow-up", () => {
  expect(refersToLatestImage("<@1488072353828180008> この画像なに")).toBe(true);
});

test("detects 見てこれ as an image follow-up", () => {
  expect(refersToLatestImage("見てこれ")).toBe(true);
});

test("detects a bare これ after a mention", () => {
  expect(refersToLatestImage("<@1488072353828180008> これ")).toBe(true);
});

test("detects a bare 見て after a mention", () => {
  expect(refersToLatestImage("<@1488072353828180008> 見て")).toBe(true);
});

test("does not treat a greeting as an image follow-up", () => {
  expect(refersToLatestImage("<@1488072353828180008> こんにちは")).toBe(false);
});

test("treats a mention-only turn as a cue for a just-posted image", () => {
  expect(isBareMentionCue("<@1488072353828180008>")).toBe(true);
  expect(stripMessageMentions("<@1488072353828180008>")).toBe("");
});

test("reads only the current message when the OpenClaw marker is present", () => {
  expect(
    currentMessageText(
      "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
    ),
  ).toBe("\n<@1488072353828180008> これ何？");
});

test("detects inbound media and Discord attachment URLs on the current turn", () => {
  expect(currentMessageHasInboundImage("media://inbound/abc.webp")).toBe(true);
  expect(
    currentMessageHasInboundImage(
      "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    ),
  ).toBe(true);
  expect(currentMessageHasInboundImage("[Image] Description: leftover flyer")).toBe(false);
  expect(currentMessageHasInboundImage("<@1488072353828180008> これ何？")).toBe(false);
});

test("resolves a これ何 turn with no inbound image", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt:
        "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
      channelId: "1015100447150837822",
    }),
  ).toBe(true);
});

test("does not resolve when the current turn already has an inbound image", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "[Current message - respond to this]\nmedia://inbound/abc.webp",
      channelId: "1015100447150837822",
    }),
  ).toBe(false);
});

test("does not resolve a Discord voice consult", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "こんにちは。",
      channelId: "1015100447150837822",
      messageProvider: "discord-voice",
    }),
  ).toBe(false);
});

test("does not resolve a Voice join brief", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "Voice join brief. Speak now.",
      channelId: "1015100447150837822",
    }),
  ).toBe(false);
});

test("still resolves これ何 when a Voice join brief is only in history", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt:
        "Voice join brief. Speak now.\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
      channelId: "1015100447150837822",
    }),
  ).toBe(true);
});

test("resolves when the channel id has a channel prefix", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "<@1488072353828180008> これ何？",
      channelId: "channel:1015100447150837822",
    }),
  ).toBe(true);
});

test("does not resolve without a channel id", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "<@1488072353828180008> これ何？",
      channelId: undefined,
    }),
  ).toBe(false);
});

test("does not resolve a custom-emoji-only turn", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "<:mocha_naki:1096420624475357274>",
      channelId: "1015100447150837822",
    }),
  ).toBe(false);
});

test("does not resolve an X status URL turn", () => {
  expect(
    shouldResolveLatestChannelImage({
      prompt: "https://x.com/i/status/2089503502834049306",
      channelId: "1015100447150837822",
    }),
  ).toBe(false);
});

test("treats png and webp attachments as images", () => {
  expect(
    isImageAttachment({
      id: "1539283939000000001",
      filename: "image.png",
      url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      contentType: "image/png",
    }),
  ).toBe(true);
  expect(
    isImageAttachment({
      id: "1539283939000000002",
      filename: "image.webp",
      url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000002/image.webp",
    }),
  ).toBe(true);
});

test("does not treat a zip attachment as an image", () => {
  expect(
    isImageAttachment({
      id: "1539283939000000003",
      filename: "archive.zip",
      url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000003/archive.zip",
      contentType: "application/zip",
    }),
  ).toBe(false);
});

test("skips malformed Discord messages and attachments", () => {
  expect(
    parseDiscordChannelMessages([
      { content: "no id" },
      {
        id: "1539283939644932116",
        attachments: ["bad", { id: "1539283939000000001" }],
        author: { bot: true },
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539283939644932116",
      content: "",
      attachments: [],
      isBot: true,
    },
  ]);
});

test("returns no messages when the Discord payload is not a list", () => {
  expect(parseDiscordChannelMessages({ id: "1539283939644932116" })).toStrictEqual([]);
});

test("parses message_reference when referenced_message is absent", () => {
  expect(
    parseDiscordChannelMessages([
      {
        id: "1539288989343809658",
        content: "<@1488072353828180008> これ何？",
        author: { bot: false },
        attachments: [],
        message_reference: { message_id: "1539283939644932116" },
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539288989343809658",
      content: "<@1488072353828180008> これ何？",
      attachments: [],
      isBot: false,
      referencedMessageId: "1539283939644932116",
    },
  ]);
});

test("parses embed image and thumbnail URLs without treating them as attachments", () => {
  expect(
    parseDiscordChannelMessages([
      {
        id: "1539660000000000001",
        content: "",
        author: { bot: false },
        attachments: [],
        embeds: [
          {
            image: { url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large" },
            thumbnail: { url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:thumb" },
          },
        ],
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539660000000000001",
      content: "",
      attachments: [],
      embeds: [
        {
          imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
          thumbnailUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:thumb",
        },
      ],
      isBot: false,
    },
  ]);
});

test("skips embeds that have no image or thumbnail url", () => {
  expect(
    parseDiscordChannelMessages([
      {
        id: "1539660000000000004",
        content: "",
        author: { bot: false },
        attachments: [],
        embeds: ["bad", { title: "Status" }, { image: { url: "" } }],
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539660000000000004",
      content: "",
      attachments: [],
      isBot: false,
    },
  ]);
});

test("uses only the marked current prompt and ignores later session messages", () => {
  expect(
    promptForLatestChannelImage({
      prompt:
        "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
      messages: [
        {
          content:
            "https://cdn.discordapp.com/attachments/1015100447150837822/1539000000000000002/old.png",
        },
      ],
    }),
  ).toBe(
    "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
  );
});

test("joins hook fields when the current-message marker is absent", () => {
  expect(
    promptForLatestChannelImage({
      prompt: "<@1488072353828180008> これ何？",
      messages: [{ content: "hello" }],
    }),
  ).toBe("<@1488072353828180008> これ何？\nhello");
});

test("parses Discord messages newest first without author names", () => {
  expect(
    parseDiscordChannelMessages([
      {
        id: "1539288989343809658",
        content: "<@1488072353828180008> これ何？",
        author: { id: "111111111111111111", bot: false },
        attachments: [],
      },
      {
        id: "1539283939644932116",
        content: "",
        author: { id: "111111111111111111", bot: false },
        attachments: [
          {
            id: "1539283939000000001",
            filename: "image.png",
            url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
            content_type: "image/webp",
          },
        ],
      },
    ]),
  ).toStrictEqual([
    {
      id: "1539288989343809658",
      content: "<@1488072353828180008> これ何？",
      attachments: [],
      isBot: false,
    },
    {
      id: "1539283939644932116",
      content: "",
      attachments: [
        {
          id: "1539283939000000001",
          filename: "image.png",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
          contentType: "image/webp",
        },
      ],
      isBot: false,
    },
  ]);
});

test("returns no image when the channel history is empty", () => {
  expect(selectLatestChannelImage([], false)).toBeUndefined();
});

test("uses an image on the current Discord message when OpenClaw did not stage it", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toStrictEqual({
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    filename: "image.png",
  });
});

test("selects the newest human image when the current turn has no attachment", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008> これ何？",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
        {
          id: "1539000000000000001",
          content: "",
          attachments: [
            {
              id: "1539000000000000002",
              filename: "old.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539000000000000002/old.png",
              contentType: "image/png",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toStrictEqual({
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    filename: "image.png",
  });
});

test("selects a reply target from message_reference when referenced_message is missing", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008> これ何？",
          attachments: [],
          isBot: false,
          referencedMessageId: "1539100000000000001",
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
        {
          id: "1539100000000000001",
          content: "",
          attachments: [
            {
              id: "1539100000000000002",
              filename: "replied.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
              contentType: "image/png",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toStrictEqual({
    messageId: "1539100000000000001",
    attachmentId: "1539100000000000002",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
    filename: "replied.png",
  });
});

test("does not pick an older unrelated image when the reply parent has no image", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008> これ何？",
          attachments: [],
          isBot: false,
          referencedMessageId: "1539200000000000001",
          referencedMessage: {
            id: "1539200000000000001",
            content: "just text",
            attachments: [],
            isBot: false,
          },
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toBeUndefined();
});

test("does not treat an adjacent embed image as a channel attachment", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539660000000000001",
          content: "",
          attachments: [],
          embeds: [
            {
              imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
            },
          ],
          isBot: false,
        },
      ],
      true,
    ),
  ).toBeUndefined();
});

test("selects a mention-only reply parent embed image after canonicalizing pbs", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
          referencedMessageId: "1539660000000000001",
          referencedMessage: {
            id: "1539660000000000001",
            content: "",
            attachments: [],
            embeds: [
              {
                imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
              },
            ],
            isBot: false,
          },
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539660000000000001",
    attachmentId: "HQD1Xqcb0AAsxcm",
    url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    filename: "HQD1Xqcb0AAsxcm",
  });
});

test("selects a reply parent embed image from channel history when referenced_message is missing", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
          referencedMessageId: "1539660000000000001",
        },
        {
          id: "1539660000000000001",
          content: "",
          attachments: [],
          embeds: [
            {
              imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
            },
          ],
          isBot: false,
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539660000000000001",
    attachmentId: "HQD1Xqcb0AAsxcm",
    url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    filename: "HQD1Xqcb0AAsxcm",
  });
});

test("selects a mention-only reply parent thumbnail embed when image is absent", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
          referencedMessage: {
            id: "1539660000000000002",
            content: "",
            attachments: [],
            embeds: [
              {
                thumbnailUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
              },
            ],
            isBot: false,
          },
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539660000000000002",
    attachmentId: "HQD1Xqcb0AAsxcm",
    url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    filename: "HQD1Xqcb0AAsxcm",
  });
});

test("selects a mention-only reply parent Discord embed image that is not pbs", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
          referencedMessage: {
            id: "1539660000000000003",
            content: "",
            attachments: [],
            embeds: [
              {
                imageUrl: "https://cdn.discordapp.com/embed.png",
              },
            ],
            isBot: false,
          },
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539660000000000003",
    attachmentId: "embed.png",
    url: "https://cdn.discordapp.com/embed.png",
    filename: "embed.png",
  });
});

test("names a trailing-slash embed image as embed-image", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
          referencedMessage: {
            id: "1539660000000000005",
            content: "",
            attachments: [],
            embeds: [
              {
                imageUrl: "https://cdn.discordapp.com/",
              },
            ],
            isBot: false,
          },
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539660000000000005",
    attachmentId: "embed-image",
    url: "https://cdn.discordapp.com/",
    filename: "embed-image",
  });
});

test("prefers a reply-referenced image over an older latest image", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008> これ何？",
          attachments: [],
          isBot: false,
          referencedMessage: {
            id: "1539100000000000001",
            content: "",
            attachments: [
              {
                id: "1539100000000000002",
                filename: "replied.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
                contentType: "image/png",
              },
            ],
            isBot: false,
          },
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toStrictEqual({
    messageId: "1539100000000000001",
    attachmentId: "1539100000000000002",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
    filename: "replied.png",
  });
});

test("skips bot images when scanning earlier channel history", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008> これ何？",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539200000000000001",
          content: "",
          attachments: [
            {
              id: "1539200000000000002",
              filename: "bot.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539200000000000002/bot.png",
              contentType: "image/png",
            },
          ],
          isBot: true,
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      false,
    ),
  ).toStrictEqual({
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    filename: "image.png",
  });
});

test("uses only the immediately previous human image for a mention-only turn", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      true,
    ),
  ).toStrictEqual({
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    filename: "image.png",
  });
});

test("does not pull an older image when a mention-only turn follows text", () => {
  expect(
    selectLatestChannelImage(
      [
        {
          id: "1539288989343809658",
          content: "<@1488072353828180008>",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539288000000000001",
          content: "hello",
          attachments: [],
          isBot: false,
        },
        {
          id: "1539283939644932116",
          content: "",
          attachments: [
            {
              id: "1539283939000000001",
              filename: "image.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
              contentType: "image/webp",
            },
          ],
          isBot: false,
        },
      ],
      true,
    ),
  ).toBeUndefined();
});

test("looks up a cached description by message and attachment id", () => {
  expect(
    lookupCachedImageDescription(
      {
        descriptions: [
          {
            imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
            messageId: "1539283939644932116",
            attachmentId: "1539283939000000001",
            url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
            description: "新しいスクリーンショット",
          },
        ],
      },
      {
        messageId: "1539283939644932116",
        attachmentId: "1539283939000000001",
      },
    ),
  ).toStrictEqual({
    imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    description: "新しいスクリーンショット",
  });
});

test("looks up a cached description by attachment url", () => {
  expect(
    lookupCachedImageDescription(
      {
        descriptions: [
          {
            imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
            messageId: "1539283939644932116",
            attachmentId: "1539283939000000001",
            url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
            description: "新しいスクリーンショット",
          },
        ],
      },
      {
        url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      },
    ),
  ).toStrictEqual({
    imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    description: "新しいスクリーンショット",
  });
});

test("looks up a cached description by image hash and not by channel", () => {
  expect(
    lookupCachedImageDescription(
      {
        descriptions: [
          {
            imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
            messageId: "1539283939644932116",
            attachmentId: "1539283939000000001",
            url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
            description: "新しいスクリーンショット",
          },
        ],
      },
      { imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81" },
    ),
  ).toStrictEqual({
    imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    messageId: "1539283939644932116",
    attachmentId: "1539283939000000001",
    url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
    description: "新しいスクリーンショット",
  });
});

test("does not reuse a description when the image hash is different", () => {
  expect(
    lookupCachedImageDescription(
      {
        descriptions: [
          {
            imageHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            messageId: "1539000000000000001",
            attachmentId: "1539000000000000002",
            url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539000000000000002/old.png",
            description: "古いチラシ",
          },
        ],
      },
      { imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81" },
    ),
  ).toBeUndefined();
});

test("serializes cache metadata without image bytes or a channel id", () => {
  expect(
    serializeImageDescriptionCache({
      descriptions: [
        {
          imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
          messageId: "1539283939644932116",
          attachmentId: "1539283939000000001",
          url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
          description: "新しいスクリーンショット",
        },
      ],
    }),
  ).toBe(`{
  "descriptions": [
    {
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "messageId": "1539283939644932116",
      "attachmentId": "1539283939000000001",
      "url": "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      "description": "新しいスクリーンショット"
    }
  ]
}
`);
});

test("treats a non-object cache file as empty", () => {
  expect(parseImageDescriptionCache("[]")).toStrictEqual({ descriptions: [] });
});

test("ignores a cache object that only has a channel id", () => {
  expect(
    parseImageDescriptionCache(`{
  "channelId": "1015100447150837822",
  "descriptions": [
    {
      "channelId": "1015100447150837822",
      "description": "古いチラシ"
    }
  ]
}
`),
  ).toStrictEqual({ descriptions: [] });
});

test("formats an uncached image as a current URL the model must inspect", () => {
  expect(
    formatLatestChannelImageContext({
      messageId: "1539283939644932116",
      attachmentId: "1539283939000000001",
      url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    }),
  ).toBe(
    "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  );
});

test("formats a hash-keyed description as the only current image", () => {
  expect(
    formatLatestChannelImageContext({
      messageId: "1539283939644932116",
      attachmentId: "1539283939000000001",
      url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      description: "新しいスクリーンショット",
    }),
  ).toBe(
    "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nDescription for this image hash only: 新しいスクリーンショット\nDo not call the image tool for this current image.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  );
});

test("reads a channel id from a channel prefix", () => {
  expect(readLatestImageChannelId({ sessionKey: "channel:1015100447150837822" })).toBe(
    "1015100447150837822",
  );
});

test("strips a channel prefix from the channelId field", () => {
  expect(readLatestImageChannelId({ channelId: "channel:1015100447150837822" })).toBe(
    "1015100447150837822",
  );
});

test("strips a channel prefix from hook context channelId", () => {
  expect(
    readLatestImageChannelId({
      context: { channelId: "channel:1015100447150837822" },
    }),
  ).toBe("1015100447150837822");
});

test("does not treat a session key without a channel marker as a channel id", () => {
  expect(readLatestImageChannelId({ sessionKey: "agent:hana:main" })).toBeUndefined();
});

test("reads a channel id from a Discord session key", () => {
  expect(
    readLatestImageChannelId({
      sessionKey: "agent:hana:discord:channel:1015100447150837822",
    }),
  ).toBe("1015100447150837822");
});

test("reads a channel id from hook context", () => {
  expect(
    readLatestImageChannelId({
      context: { channelId: "1015100447150837822" },
    }),
  ).toBe("1015100447150837822");
});

test("hashes image bytes without keeping the bytes", () => {
  expect(hashImageBytes(Uint8Array.from([1, 2, 3]))).toBe(
    "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
  );
});

test("injects the reply-referenced image instead of a newer channel image", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt:
          "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("uncached reply expand without describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
            referencedMessage: {
              id: "1539100000000000001",
              content: "",
              attachments: [
                {
                  id: "1539100000000000002",
                  filename: "replied.png",
                  url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
                  contentType: "image/png",
                },
              ],
              isBot: false,
            },
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539100000000000001\nattachmentId=1539100000000000002\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("fetches a reply image that is missing from the recent channel page", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("fetched reply expand without describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
            referencedMessageId: "1539100000000000001",
          },
        ],
        fetchChannelMessage: async () => ({
          id: "1539100000000000001",
          content: "",
          attachments: [
            {
              id: "1539100000000000002",
              filename: "replied.png",
              url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png",
              contentType: "image/png",
            },
          ],
          isBot: false,
        }),
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539100000000000001\nattachmentId=1539100000000000002\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539100000000000002/replied.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("does not inject an older image when the current turn replies to text", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("text reply must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
            referencedMessageId: "1539200000000000001",
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchChannelMessage: async () => ({
          id: "1539200000000000001",
          content: "just text",
          attachments: [],
          isBot: false,
        }),
        fetchImage: async () => {
          throw new Error("text reply must not fetch an image");
        },
      },
    ),
  ).toBeUndefined();
});

test("injects a mention-only reply parent embed image after canonicalizing pbs", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "[Current message - respond to this]\n<@1488072353828180008>",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("embed reply expand without describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008>",
            attachments: [],
            isBot: false,
            referencedMessageId: "1539660000000000001",
          },
        ],
        fetchChannelMessage: async () => ({
          id: "1539660000000000001",
          content: "",
          attachments: [],
          embeds: [
            {
              imageUrl: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
            },
          ],
          isBot: false,
        }),
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539660000000000001\nattachmentId=HQD1Xqcb0AAsxcm\nurl=https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("injects the latest channel image URL for これ何 when the cache misses", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt:
          "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("uncached expand without describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("reuses a hash-keyed description and ignores an older leftover description", async () => {
  const described: string[] = [];
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt:
          "old [Image] Description: leftover flyer\n[Current message - respond to this]\n<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => `{
  "descriptions": [
    {
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "messageId": "1539283939644932116",
      "attachmentId": "1539283939000000001",
      "url": "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      "description": "新しいスクリーンショット"
    }
  ]
}
`,
        writeCache: async () => {
          throw new Error("cache must not be rewritten on a hash hit");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => {
          described.push("called");
          return "should not describe on hash hit";
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nDescription for this image hash only: 新しいスクリーンショット\nDo not call the image tool for this current image.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
  expect(described).toStrictEqual([]);
});

test("does not reuse an older hash when the latest attachment bytes changed", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => `{
  "descriptions": [
    {
      "imageHash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "messageId": "1539000000000000001",
      "attachmentId": "1539000000000000002",
      "url": "https://cdn.discordapp.com/attachments/1015100447150837822/1539000000000000002/old.png",
      "description": "古いチラシ"
    }
  ]
}
`,
        writeCache: async () => undefined,
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => "新しいスクリーンショット",
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nDescription for this image hash only: 新しいスクリーンショット\nDo not call the image tool for this current image.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("writes only hash-keyed metadata after describing a new image", async () => {
  const written: string[] = [];
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async (text: string) => {
          written.push(text);
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => "新しいスクリーンショット",
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nDescription for this image hash only: 新しいスクリーンショット\nDo not call the image tool for this current image.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
  expect(written).toStrictEqual([
    `{
  "descriptions": [
    {
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "messageId": "1539283939644932116",
      "attachmentId": "1539283939000000001",
      "url": "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
      "description": "新しいスクリーンショット"
    }
  ]
}
`,
  ]);
});

test("falls back to the current URL when vision fails after a hash miss", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("failed describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => {
          throw new Error("vision down");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("still injects the current URL when image bytes cannot be fetched", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("failed image fetch must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => {
          throw new Error("cdn down");
        },
        describeImage: async () => {
          throw new Error("failed image fetch must not describe");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("returns undefined when channel history has no image", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("empty history must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008> これ何？",
            attachments: [],
            isBot: false,
          },
        ],
        fetchImage: async () => {
          throw new Error("empty history must not fetch");
        },
      },
    ),
  ).toBeUndefined();
});

test("returns undefined when listing channel messages fails", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("failed list must not write");
        },
        listChannelMessages: async () => {
          throw new Error("discord down");
        },
        fetchImage: async () => {
          throw new Error("failed list must not fetch");
        },
      },
    ),
  ).toBeUndefined();
});

test("injects the previous attachment when the user only mentions the bot after posting an image", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "[Current message - respond to this]\n<@1488072353828180008>",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("mention-only expand without describe must not write");
        },
        listChannelMessages: async () => [
          {
            id: "1539288989343809658",
            content: "<@1488072353828180008>",
            attachments: [],
            isBot: false,
          },
          {
            id: "1539283939644932116",
            content: "",
            attachments: [
              {
                id: "1539283939000000001",
                filename: "image.png",
                url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                contentType: "image/webp",
              },
            ],
            isBot: false,
          },
        ],
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
});

test("lists Discord messages with the stripped channel snowflake", async () => {
  const listed: string[] = [];
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> これ何？",
        channelId: "channel:1015100447150837822",
      },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("prefixed channel expand without describe must not write");
        },
        listChannelMessages: async (channelId: string) => {
          listed.push(channelId);
          return [
            {
              id: "1539288989343809658",
              content: "<@1488072353828180008> これ何？",
              attachments: [],
              isBot: false,
            },
            {
              id: "1539283939644932116",
              content: "",
              attachments: [
                {
                  id: "1539283939000000001",
                  filename: "image.png",
                  url: "https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png",
                  contentType: "image/webp",
                },
              ],
              isBot: false,
            },
          ];
        },
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Current Discord image for this turn. This is the latest referenced or attached image, not an older image from session history.\nmessageId=1539283939644932116\nattachmentId=1539283939000000001\nurl=https://cdn.discordapp.com/attachments/1015100447150837822/1539283939000000001/image.png\nhash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81\nCall the image tool on this URL before answering.\nIgnore any older [Image] Description blocks that do not match this messageId, attachmentId, url, or hash. Do not reuse a previous image description for a different image.\nNever output NO_REPLY. Always reply in character about this source even if it was described earlier.",
  });
  expect(listed).toStrictEqual(["1015100447150837822"]);
});

test("does not fetch Discord history for a greeting", async () => {
  expect(
    await expandLatestChannelImagePrompt(
      {
        prompt: "<@1488072353828180008> こんにちは",
        channelId: "1015100447150837822",
      },
      {
        readCache: async () => {
          throw new Error("greeting must not read cache");
        },
        writeCache: async () => {
          throw new Error("greeting must not write");
        },
        listChannelMessages: async () => {
          throw new Error("greeting must not list messages");
        },
        fetchImage: async () => {
          throw new Error("greeting must not fetch");
        },
      },
    ),
  ).toBeUndefined();
});
