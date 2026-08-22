// Runs with bun.

import {
  mergeMentionPeople,
  parseGuildMembers,
  parseMentionCache,
  peopleFromAliases,
  rewriteOutboundMentionMessage,
  rewriteOutboundMentions,
  serializeMentionCache,
} from "./outbound-mentions.ts";

test("parses username global_name and nick from Discord guild members JSON", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          id: "2222222222222222222",
          username: "otheruser",
          global_name: "DisplayName",
        },
        nick: "表示名",
      },
    ]),
  ).toStrictEqual([
    {
      userId: "2222222222222222222",
      names: ["otheruser", "DisplayName", "表示名"],
    },
  ]);
});

test("skips a guild member with a missing user id", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          username: "otheruser",
          global_name: "DisplayName",
        },
        nick: "表示名",
      },
    ]),
  ).toStrictEqual([]);
});

test("skips a guild member with an empty user id", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          id: "",
          username: "otheruser",
        },
      },
    ]),
  ).toStrictEqual([]);
});

test("skips empty name strings on a guild member", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          id: "2222222222222222222",
          username: "otheruser",
          global_name: "",
        },
        nick: "",
      },
    ]),
  ).toStrictEqual([
    {
      userId: "2222222222222222222",
      names: ["otheruser"],
    },
  ]);
});

test("skips a non-object guild member entry", () => {
  expect(parseGuildMembers(["otheruser", null, 1])).toStrictEqual([]);
});

test("returns no people when guild members JSON is not an array", () => {
  expect(parseGuildMembers({ user: { id: "2222222222222222222" } })).toStrictEqual([]);
});

test("skips a member whose user is missing", () => {
  expect(parseGuildMembers([{ nick: "表示名" }])).toStrictEqual([]);
});

test("skips a member whose user id is not a string", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          id: 1,
          username: "otheruser",
        },
      },
    ]),
  ).toStrictEqual([]);
});

test("ignores a null global_name and nick", () => {
  expect(
    parseGuildMembers([
      {
        user: {
          id: "2222222222222222222",
          username: "otheruser",
          global_name: null,
        },
        nick: null,
      },
    ]),
  ).toStrictEqual([
    {
      userId: "2222222222222222222",
      names: ["otheruser"],
    },
  ]);
});

test("builds people from fleet mentionAliases handles", () => {
  expect(
    peopleFromAliases({
      OtherUser: "111111111111111111",
    }),
  ).toStrictEqual([
    {
      userId: "111111111111111111",
      names: ["OtherUser"],
    },
  ]);
});

test("skips empty alias handles and empty alias user ids", () => {
  expect(
    peopleFromAliases({
      "": "111111111111111111",
      OtherUser: "",
    }),
  ).toStrictEqual([]);
});

test("merges people unique by userId and unions names", () => {
  expect(
    mergeMentionPeople(
      [
        {
          userId: "2222222222222222222",
          names: ["otheruser", "otheruser"],
        },
      ],
      [
        {
          userId: "2222222222222222222",
          names: ["DisplayName"],
        },
        {
          userId: "111111111111111111",
          names: ["OtherUser"],
        },
      ],
    ),
  ).toStrictEqual([
    {
      userId: "2222222222222222222",
      names: ["otheruser", "DisplayName"],
    },
    {
      userId: "111111111111111111",
      names: ["OtherUser"],
    },
  ]);
});

test("rewrites a known username to a Discord mention", () => {
  expect(
    rewriteOutboundMentions("hello @otheruser", [
      {
        userId: "2222222222222222222",
        names: ["otheruser"],
      },
    ]),
  ).toBe("hello <@2222222222222222222>");
});

test("rewrites a known display name to a Discord mention", () => {
  expect(
    rewriteOutboundMentions("@DisplayName hi", [
      {
        userId: "2222222222222222222",
        names: ["DisplayName"],
      },
    ]),
  ).toBe("<@2222222222222222222> hi");
});

test("rewrites a known Japanese display name to a Discord mention", () => {
  expect(
    rewriteOutboundMentions(" @表示名 ", [
      {
        userId: "2222222222222222222",
        names: ["表示名"],
      },
    ]),
  ).toBe(" <@2222222222222222222> ");
});

test("rewrites a Japanese display name after an ideographic comma", () => {
  expect(
    rewriteOutboundMentions("あーう、@表示名 ちゃんに", [
      {
        userId: "2222222222222222222",
        names: ["表示名"],
      },
    ]),
  ).toBe("あーう、<@2222222222222222222> ちゃんに");
});

test("rewrites a known nick to a Discord mention", () => {
  expect(
    rewriteOutboundMentions("hey @表示名!", [
      {
        userId: "2222222222222222222",
        names: ["otheruser", "DisplayName", "表示名"],
      },
    ]),
  ).toBe("hey <@2222222222222222222>!");
});

test("rewrites a fleet mentionAliases handle", () => {
  expect(
    rewriteOutboundMentions("ping @OtherUser", [
      {
        userId: "111111111111111111",
        names: ["OtherUser"],
      },
    ]),
  ).toBe("ping <@111111111111111111>");
});

test("rewrites the longest matching name first", () => {
  expect(
    rewriteOutboundMentions("@DisplayName and @Display", [
      {
        userId: "111111111111111111",
        names: ["Display"],
      },
      {
        userId: "2222222222222222222",
        names: ["DisplayName"],
      },
    ]),
  ).toBe("<@2222222222222222222> and <@111111111111111111>");
});

test("leaves an existing snowflake mention unchanged", () => {
  expect(
    rewriteOutboundMentions("already <@2222222222222222222>", [
      {
        userId: "2222222222222222222",
        names: ["otheruser"],
      },
    ]),
  ).toBe("already <@2222222222222222222>");
});

test("leaves an existing nick snowflake mention unchanged", () => {
  expect(
    rewriteOutboundMentions("already <@!2222222222222222222>", [
      {
        userId: "2222222222222222222",
        names: ["otheruser"],
      },
    ]),
  ).toBe("already <@!2222222222222222222>");
});

test("leaves @everyone unchanged", () => {
  expect(
    rewriteOutboundMentions("hello @everyone", [
      {
        userId: "2222222222222222222",
        names: ["everyone", "otheruser"],
      },
    ]),
  ).toBe("hello @everyone");
});

test("leaves @here unchanged", () => {
  expect(
    rewriteOutboundMentions("hello @here", [
      {
        userId: "2222222222222222222",
        names: ["here"],
      },
    ]),
  ).toBe("hello @here");
});

test("leaves an unknown at-name unchanged", () => {
  expect(
    rewriteOutboundMentions("hello @unknown", [
      {
        userId: "2222222222222222222",
        names: ["otheruser"],
      },
    ]),
  ).toBe("hello @unknown");
});

test("leaves text unchanged when no people are known", () => {
  expect(rewriteOutboundMentions("hello @otheruser", [])).toBe("hello @otheruser");
});

test("does not invent a user id for a name that is not in the catalog", () => {
  expect(
    rewriteOutboundMentions("@OtherUser @unknown", [
      {
        userId: "111111111111111111",
        names: ["OtherUser"],
      },
    ]),
  ).toBe("<@111111111111111111> @unknown");
});

test("escapes regex metacharacters in a known username", () => {
  expect(
    rewriteOutboundMentions("hi @other.user", [
      {
        userId: "2222222222222222222",
        names: ["other.user"],
      },
    ]),
  ).toBe("hi <@2222222222222222222>");
});

test("parses an empty cache when the file is missing", () => {
  expect(parseMentionCache(undefined)).toStrictEqual({ people: [] });
});

test("parses a non-object cache file as empty metadata", () => {
  expect(parseMentionCache("[]")).toStrictEqual({ people: [] });
});

test("parses cache people and skips invalid entries", () => {
  expect(
    parseMentionCache(`{
  "people": [
    {
      "userId": "2222222222222222222",
      "names": ["otheruser", "", "DisplayName"]
    },
    {
      "userId": "",
      "names": ["OtherUser"]
    },
    {
      "userId": "111111111111111111"
    },
    "otheruser"
  ]
}
`),
  ).toStrictEqual({
    people: [
      {
        userId: "2222222222222222222",
        names: ["otheruser", "DisplayName"],
      },
    ],
  });
});

test("serializes cache metadata without extra fields", () => {
  expect(
    serializeMentionCache({
      people: [
        {
          userId: "2222222222222222222",
          names: ["otheruser", "otheruser", "DisplayName", "表示名"],
        },
      ],
    }),
  ).toBe(`{
  "people": [
    {
      "userId": "2222222222222222222",
      "names": [
        "otheruser",
        "DisplayName",
        "表示名"
      ]
    }
  ]
}
`);
});

test("fetches guild members when the cache catalog is empty and persists metadata", async () => {
  const fetched: string[] = [];
  const written: string[] = [];
  expect(
    await rewriteOutboundMentionMessage(
      {
        text: "@otheruser @表示名 @OtherUser",
        guildIds: ["1015100446660100199"],
        aliases: { OtherUser: "111111111111111111" },
        cacheText: undefined,
      },
      {
        listGuildMembers: async (guildId: string) => {
          fetched.push(guildId);
          return [
            {
              userId: "2222222222222222222",
              names: ["otheruser", "DisplayName", "表示名"],
            },
          ];
        },
        writeCache: async (text: string) => {
          written.push(text);
        },
      },
    ),
  ).toBe("<@2222222222222222222> <@2222222222222222222> <@111111111111111111>");
  expect(fetched).toStrictEqual(["1015100446660100199"]);
  expect(written).toStrictEqual([
    `{
  "people": [
    {
      "userId": "2222222222222222222",
      "names": [
        "otheruser",
        "DisplayName",
        "表示名"
      ]
    }
  ]
}
`,
  ]);
});

test("does not refetch guild members when the cache catalog is present", async () => {
  expect(
    await rewriteOutboundMentionMessage(
      {
        text: "@otheruser",
        guildIds: ["1015100446660100199"],
        aliases: {},
        cacheText: `{
  "people": [
    {
      "userId": "2222222222222222222",
      "names": ["otheruser"]
    }
  ]
}
`,
      },
      {
        listGuildMembers: async () => {
          throw new Error("catalog must not refetch when cache people are present");
        },
        writeCache: async () => {
          throw new Error("unchanged cache must not be rewritten");
        },
      },
    ),
  ).toBe("<@2222222222222222222>");
});

test("merges members from every configured guild", async () => {
  const fetched: string[] = [];
  expect(
    await rewriteOutboundMentionMessage(
      {
        text: "@otheruser @OtherUser",
        guildIds: ["1015100446660100199", "397452885182644224"],
        aliases: {},
        cacheText: undefined,
      },
      {
        listGuildMembers: async (guildId: string) => {
          fetched.push(guildId);
          return guildId === "1015100446660100199"
            ? [
                {
                  userId: "2222222222222222222",
                  names: ["otheruser"],
                },
              ]
            : [
                {
                  userId: "111111111111111111",
                  names: ["OtherUser"],
                },
              ];
        },
        writeCache: async () => undefined,
      },
    ),
  ).toBe("<@2222222222222222222> <@111111111111111111>");
  expect(fetched).toStrictEqual(["1015100446660100199", "397452885182644224"]);
});

test("rewrites from aliases without fetching when no guild ids are configured", async () => {
  expect(
    await rewriteOutboundMentionMessage(
      {
        text: "@OtherUser @unknown",
        guildIds: [],
        aliases: { OtherUser: "111111111111111111" },
        cacheText: undefined,
      },
      {
        listGuildMembers: async () => {
          throw new Error("aliases-only rewrite must not list guild members");
        },
        writeCache: async () => {
          throw new Error("empty catalog must not write an unchanged cache");
        },
      },
    ),
  ).toBe("<@111111111111111111> @unknown");
});
