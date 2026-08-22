// Runs with bun.

import {
  customEmojiCdnUrl,
  customEmojiMarkup,
  expandCustomEmojiPrompt,
  formatCustomEmojiContext,
  hashImageBytes,
  isCustomEmojiOnlyMessage,
  lookupCachedDescription,
  parseCustomEmojiCache,
  parseCustomEmojis,
  rewriteOutboundCustomEmojis,
  rewriteOutboundCustomEmojiMessage,
  rewriteShortCustomEmojis,
  serializeCustomEmojiCache,
} from "./custom-emoji.ts";

test("parses a static custom emoji", () => {
  expect(parseCustomEmojis("<:mocha_naki:1096420624475357274>")).toStrictEqual([
    { name: "mocha_naki", id: "1096420624475357274", animated: false },
  ]);
});

test("parses an animated custom emoji among text", () => {
  expect(parseCustomEmojis("これ <a:skp_naki:1111111111111111111> だよ")).toStrictEqual([
    { name: "skp_naki", id: "1111111111111111111", animated: true },
  ]);
});

test("treats a message of only custom emoji as emoji-only", () => {
  expect(isCustomEmojiOnlyMessage("<:mocha_naki:1096420624475357274>")).toBe(true);
});

test("does not treat mixed text and emoji as emoji-only", () => {
  expect(isCustomEmojiOnlyMessage("かわいい <:mocha_naki:1096420624475357274>")).toBe(false);
});

test("builds static and animated markup and CDN URLs", () => {
  expect(
    customEmojiMarkup({ name: "mocha_naki", id: "1096420624475357274", animated: false }),
  ).toBe("<:mocha_naki:1096420624475357274>");
  expect(customEmojiMarkup({ name: "skp_naki", id: "1111111111111111111", animated: true })).toBe(
    "<a:skp_naki:1111111111111111111>",
  );
  expect(
    customEmojiCdnUrl({ name: "mocha_naki", id: "1096420624475357274", animated: false }),
  ).toBe("https://cdn.discordapp.com/emojis/1096420624475357274.png");
  expect(customEmojiCdnUrl({ name: "skp_naki", id: "1111111111111111111", animated: true })).toBe(
    "https://cdn.discordapp.com/emojis/1111111111111111111.gif",
  );
});

test("hashes image bytes without keeping the bytes", () => {
  expect(hashImageBytes(Uint8Array.from([1, 2, 3]))).toBe(
    "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
  );
});

test("looks up a cached description by name and image hash", () => {
  expect(
    lookupCachedDescription(
      {
        catalog: [],
        descriptions: [
          {
            name: "mocha_naki",
            id: "1096420624475357274",
            animated: false,
            imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
            description: "泣いている茶色いキャラクター",
          },
        ],
      },
      { name: "mocha_naki", id: "1096420624475357274", animated: false },
      "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    ),
  ).toStrictEqual({
    name: "mocha_naki",
    id: "1096420624475357274",
    animated: false,
    imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
    description: "泣いている茶色いキャラクター",
  });
});

test("does not reuse a description when the image hash changed", () => {
  expect(
    lookupCachedDescription(
      {
        catalog: [],
        descriptions: [
          {
            name: "mocha_naki",
            id: "1096420624475357274",
            animated: false,
            imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
            description: "泣いている茶色いキャラクター",
          },
        ],
      },
      { name: "mocha_naki", id: "1096420624475357274", animated: false },
      "ea80334363eed145dfeee51ebae7dc3f1cd7d0c7879f8bfd2070c061d3c33f56",
    ),
  ).toBeUndefined();
});

test("serializes cache metadata without image bytes", () => {
  expect(
    serializeCustomEmojiCache({
      catalog: [{ name: "cola", id: "2222222222222222222", animated: false }],
      descriptions: [
        {
          name: "mocha_naki",
          id: "1096420624475357274",
          animated: false,
          imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
          description: "泣いている茶色いキャラクター",
        },
      ],
    }),
  ).toBe(`{
  "catalog": [
    {
      "name": "cola",
      "id": "2222222222222222222",
      "animated": false
    }
  ],
  "descriptions": [
    {
      "name": "mocha_naki",
      "id": "1096420624475357274",
      "animated": false,
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "description": "泣いている茶色いキャラクター"
    }
  ]
}
`);
});

test("parses an empty cache when the file is missing", () => {
  expect(parseCustomEmojiCache(undefined)).toStrictEqual({ catalog: [], descriptions: [] });
});

test("parses a non-object cache file as empty metadata", () => {
  expect(parseCustomEmojiCache("[]")).toStrictEqual({ catalog: [], descriptions: [] });
});

test("formats inbound emoji descriptions and the sendable catalog", () => {
  expect(
    formatCustomEmojiContext({
      inbound: [
        {
          name: "mocha_naki",
          id: "1096420624475357274",
          animated: false,
          imageHash: "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
          description: "泣いている茶色いキャラクター",
        },
      ],
      catalog: [{ name: "cola", id: "2222222222222222222", animated: false }],
      emojiOnly: true,
    }),
  ).toBe(
    "Custom emoji in the current Discord message. These are images already described below. Do not call the image tool for them.\n:mocha_naki: <:mocha_naki:1096420624475357274> hash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81 泣いている茶色いキャラクター\nThe user sent only custom emoji. Reply in character to what the image shows.\nSendable Discord custom emojis. Write only <:name:id> or <a:name:id> when it clearly fits the moment. Do not write :name:. Do not use them by default.\nname=cola markup=<:cola:2222222222222222222>",
  );
});

test("describes a new custom emoji and writes metadata only", async () => {
  const written: string[] = [];
  expect(
    await expandCustomEmojiPrompt(
      {
        prompt: "<:mocha_naki:1096420624475357274>",
        guildIds: ["1015100446660100199"],
      },
      {
        readCache: async () => undefined,
        writeCache: async (text: string) => {
          written.push(text);
        },
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => "泣いている茶色いキャラクター",
        listGuildEmojis: async () => [{ name: "cola", id: "2222222222222222222", animated: false }],
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Custom emoji in the current Discord message. These are images already described below. Do not call the image tool for them.\n:mocha_naki: <:mocha_naki:1096420624475357274> hash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81 泣いている茶色いキャラクター\nThe user sent only custom emoji. Reply in character to what the image shows.\nSendable Discord custom emojis. Write only <:name:id> or <a:name:id> when it clearly fits the moment. Do not write :name:. Do not use them by default.\nname=cola markup=<:cola:2222222222222222222>",
  });
  expect(written).toStrictEqual([
    `{
  "catalog": [
    {
      "name": "cola",
      "id": "2222222222222222222",
      "animated": false
    }
  ],
  "descriptions": [
    {
      "name": "mocha_naki",
      "id": "1096420624475357274",
      "animated": false,
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "description": "泣いている茶色いキャラクター"
    }
  ]
}
`,
  ]);
});

test("does not call vision when name and image hash already match", async () => {
  const described: string[] = [];
  expect(
    await expandCustomEmojiPrompt(
      {
        prompt: "<:mocha_naki:1096420624475357274>",
        guildIds: ["1015100446660100199"],
      },
      {
        readCache: async () => `{
  "catalog": [
    {
      "name": "cola",
      "id": "2222222222222222222",
      "animated": false
    }
  ],
  "descriptions": [
    {
      "name": "mocha_naki",
      "id": "1096420624475357274",
      "animated": false,
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "description": "泣いている茶色いキャラクター"
    }
  ]
}
`,
        writeCache: async () => {
          throw new Error("cache must not be rewritten on a hit");
        },
        fetchImage: async () => Uint8Array.from([1, 2, 3]),
        describeImage: async () => {
          described.push("called");
          return "新しい説明";
        },
        listGuildEmojis: async () => {
          throw new Error("catalog must not refetch when inbound id is already listed");
        },
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Custom emoji in the current Discord message. These are images already described below. Do not call the image tool for them.\n:mocha_naki: <:mocha_naki:1096420624475357274> hash=039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81 泣いている茶色いキャラクター\nThe user sent only custom emoji. Reply in character to what the image shows.\nSendable Discord custom emojis. Write only <:name:id> or <a:name:id> when it clearly fits the moment. Do not write :name:. Do not use them by default.\nname=cola markup=<:cola:2222222222222222222>",
  });
  expect(described).toStrictEqual([]);
});

test("reanalyzes when the image hash for the same name changes", async () => {
  expect(
    await expandCustomEmojiPrompt(
      {
        prompt: "見て <:mocha_naki:1096420624475357274>",
        guildIds: [],
      },
      {
        readCache: async () => `{
  "catalog": [],
  "descriptions": [
    {
      "name": "mocha_naki",
      "id": "1096420624475357274",
      "animated": false,
      "imageHash": "039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81",
      "description": "古い説明"
    }
  ]
}
`,
        writeCache: async () => undefined,
        fetchImage: async () => Uint8Array.from([112, 110, 103, 45, 98, 121, 116, 101, 115]),
        describeImage: async () => "新しい絵柄の説明",
        listGuildEmojis: async () => [],
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Custom emoji in the current Discord message. These are images already described below. Do not call the image tool for them.\n:mocha_naki: <:mocha_naki:1096420624475357274> hash=ea80334363eed145dfeee51ebae7dc3f1cd7d0c7879f8bfd2070c061d3c33f56 新しい絵柄の説明",
  });
});

test("injects the sendable catalog on a text message after loading guild emoji names", async () => {
  expect(
    await expandCustomEmojiPrompt(
      { prompt: "こんにちは", guildIds: ["1015100446660100199"] },
      {
        readCache: async () => undefined,
        writeCache: async () => undefined,
        fetchImage: async () => {
          throw new Error("text-only catalog load must not fetch images");
        },
        describeImage: async () => {
          throw new Error("text-only catalog load must not describe images");
        },
        listGuildEmojis: async () => [{ name: "cola", id: "2222222222222222222", animated: false }],
      },
    ),
  ).toStrictEqual({
    appendContext:
      "Sendable Discord custom emojis. Write only <:name:id> or <a:name:id> when it clearly fits the moment. Do not write :name:. Do not use them by default.\nname=cola markup=<:cola:2222222222222222222>",
  });
});

test("skips inbound emoji analysis when the image cannot be fetched", async () => {
  expect(
    await expandCustomEmojiPrompt(
      { prompt: "<:mocha_naki:1096420624475357274>", guildIds: [] },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("failed image fetch must not write");
        },
        fetchImage: async () => {
          throw new Error("cdn down");
        },
        describeImage: async () => {
          throw new Error("failed image fetch must not describe");
        },
        listGuildEmojis: async () => [],
      },
    ),
  ).toBeUndefined();
});

test("rewrites a short catalog name to animated markup", () => {
  expect(
    rewriteShortCustomEmojis(":moka:", [
      { name: "moka", id: "891055953796026448", animated: true },
    ]),
  ).toBe("<a:moka:891055953796026448>");
});

test("leaves already-correct animated markup unchanged", () => {
  expect(
    rewriteShortCustomEmojis("<a:moka:891055953796026448>", [
      { name: "moka", id: "891055953796026448", animated: true },
    ]),
  ).toBe("<a:moka:891055953796026448>");
});

test("leaves already-correct static markup unchanged", () => {
  expect(
    rewriteShortCustomEmojis("<:cola:2222222222222222222>", [
      { name: "cola", id: "2222222222222222222", animated: false },
    ]),
  ).toBe("<:cola:2222222222222222222>");
});

test("leaves an unknown short name unchanged", () => {
  expect(
    rewriteShortCustomEmojis(":unknown:", [
      { name: "moka", id: "891055953796026448", animated: true },
    ]),
  ).toBe(":unknown:");
});

test("rewrites a short catalog name inside a mixed sentence", () => {
  expect(
    rewriteShortCustomEmojis("遊ぼうね！:moka:", [
      { name: "moka", id: "891055953796026448", animated: true },
    ]),
  ).toBe("遊ぼうね！<a:moka:891055953796026448>");
});

test("prefers the animated catalog entry when two ids share a name", () => {
  expect(
    rewriteShortCustomEmojis(":moka:", [
      { name: "moka", id: "1111111111111111111", animated: false },
      { name: "moka", id: "891055953796026448", animated: true },
    ]),
  ).toBe("<a:moka:891055953796026448>");
});

test("leaves short names unchanged when the catalog is empty", () => {
  expect(rewriteShortCustomEmojis(":moka:", [])).toBe(":moka:");
});

test("rewrites outbound short names from a cache catalog", () => {
  expect(
    rewriteOutboundCustomEmojis(
      "遊ぼうね！:moka:",
      `{
  "catalog": [
    {
      "name": "moka",
      "id": "891055953796026448",
      "animated": true
    }
  ],
  "descriptions": []
}
`,
    ),
  ).toBe("遊ぼうね！<a:moka:891055953796026448>");
});

test("fetches guild emojis when the outbound cache catalog is empty", async () => {
  const written: string[] = [];
  const listed: string[] = [];
  expect(
    await rewriteOutboundCustomEmojiMessage(
      {
        text: "遊ぼうね！:moka:",
        guildIds: ["1015100446660100199"],
        cacheText: undefined,
      },
      {
        listGuildEmojis: async (guildId: string) => {
          listed.push(guildId);
          return [{ name: "moka", id: "891055953796026448", animated: true }];
        },
        writeCache: async (text: string) => {
          written.push(text);
        },
      },
    ),
  ).toBe("遊ぼうね！<a:moka:891055953796026448>");
  expect(listed).toStrictEqual(["1015100446660100199"]);
  expect(written).toStrictEqual([
    `{
  "catalog": [
    {
      "name": "moka",
      "id": "891055953796026448",
      "animated": true
    }
  ],
  "descriptions": []
}
`,
  ]);
});

test("does not list guild emojis when the outbound cache already has a catalog", async () => {
  expect(
    await rewriteOutboundCustomEmojiMessage(
      {
        text: ":moka:",
        guildIds: ["1015100446660100199"],
        cacheText: `{
  "catalog": [
    {
      "name": "moka",
      "id": "891055953796026448",
      "animated": true
    }
  ],
  "descriptions": []
}
`,
      },
      {
        listGuildEmojis: async () => {
          throw new Error("cached catalog must not list guild emojis");
        },
        writeCache: async () => {
          throw new Error("cached catalog must not write");
        },
      },
    ),
  ).toBe("<a:moka:891055953796026448>");
});

test("returns undefined when there are no custom emojis and no catalog", async () => {
  expect(
    await expandCustomEmojiPrompt(
      { prompt: "こんにちは", guildIds: [] },
      {
        readCache: async () => undefined,
        writeCache: async () => {
          throw new Error("empty expand must not write");
        },
        fetchImage: async () => {
          throw new Error("empty expand must not fetch");
        },
        describeImage: async () => {
          throw new Error("empty expand must not describe");
        },
        listGuildEmojis: async () => [],
      },
    ),
  ).toBeUndefined();
});
